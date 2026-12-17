import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import MongoStore from 'connect-mongo'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../app.js'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import PlatformSettings from '../models/PlatformSettings.js'
import Restaurant from '../models/Restaurant.js'
import Rider from '../models/Rider.js'
import User from '../models/User.js'
import { ensureAdminAccount, resetDatabase } from '../utils/resetDb.js'
import { ensureCatalogSeeded } from '../utils/seed.js'

process.env.NODE_ENV = 'test'

let mongod
let app
let adminAgent
let customerAgent

before(async () => {
  mongod = await MongoMemoryServer.create({
    instance: {
      launchTimeout: 60000,
    },
  })
  await mongoose.connect(mongod.getUri())

  const store = MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: 'sessions',
  })
  app = createApp({ sessionStore: store, sessionSecret: 'test-session-secret-key-123456' })
  adminAgent = request.agent(app)
  customerAgent = request.agent(app)
})

after(async () => {
  await mongoose.disconnect()
  if (mongod) await mongod.stop()
})

describe('Database Reset, Admin Seed & Catalog CRUD Integration', () => {
  it('requires explicit confirmation before resetting database', async () => {
    await assert.rejects(
      () => resetDatabase({ confirm: false }),
      /explicit confirmation is required/i
    )
  })

  it('wipes all application collections & sessions and creates exactly one admin (admin / admin123)', async () => {
    await ensureCatalogSeeded()
    await mongoose.connection.db.collection('sessions').insertOne({
      _id: 'old-session-id',
      expires: new Date(Date.now() + 60000),
      session: '{}',
    })

    const summary = await resetDatabase({ confirm: true })
    assert.equal(summary.remainingCounts.users, 1)
    assert.equal(summary.remainingCounts.restaurants, 0)
    assert.equal(summary.remainingCounts.fooditems, 0)
    assert.equal(summary.remainingCounts.categories, 0)
    assert.equal(summary.remainingCounts.orders, 0)
    assert.equal(summary.remainingCounts.riders, 0)
    assert.equal(summary.remainingCounts.paymentmethods, 0)
    assert.equal(summary.remainingCounts.platformsettings, 0)
    assert.equal(summary.remainingCounts.sessions, 0)

    // Calling ensureAdminAccount again does not create duplicate admin
    const second = await ensureAdminAccount()
    assert.equal(second.created, false)
    assert.equal(await User.countDocuments(), 1)
  })

  it('allows admin / admin123 login and blocks unauthorized catalog mutations', async () => {
    // Unauthenticated blocked
    const unauthRest = await request(app).post('/api/restaurants').send({ name: 'Nope' })
    assert.equal(unauthRest.status, 401)
    const unauthUpload = await request(app).post('/api/upload')
    assert.equal(unauthUpload.status, 401)

    // Customer registered & blocked from admin CRUD
    const reg = await customerAgent.post('/api/auth/register').send({
      name: 'Fresh Customer',
      email: 'fresh@example.com',
      phone: '9876543219',
      password: 'Password123',
    })
    assert.equal(reg.status, 201)
    const custCreateRest = await customerAgent.post('/api/restaurants').send({ name: 'Blocked Rest' })
    assert.equal(custCreateRest.status, 403)
    const custUpload = await customerAgent.post('/api/upload')
    assert.equal(custUpload.status, 403)

    // Admin login succeeds
    const loginRes = await adminAgent.post('/api/auth/login').send({
      role: 'admin',
      identifier: 'admin',
      password: 'admin123',
    })
    assert.equal(loginRes.status, 200)
    assert.equal(loginRes.body.user.username, 'admin')
    assert.equal(loginRes.body.user.role, 'admin')
  })

  it('supports full Restaurant, Category, and FoodItem CRUD with integrity guards', async () => {
    // Create Category
    const catRes = await adminAgent.post('/api/categories').send({
      name: 'Seafood',
      emoji: '🐟',
      description: 'Fresh coastal dishes',
      image: 'https://res.cloudinary.com/demo/image/upload/v1/bytzo/categories/seafood.jpg',
      imagePublicId: 'bytzo/categories/seafood',
    })
    assert.equal(catRes.status, 201)
    assert.equal(catRes.body.category.imagePublicId, 'bytzo/categories/seafood')

    // Duplicate category blocked
    const dupCat = await adminAgent.post('/api/categories').send({ name: 'seafood' })
    assert.equal(dupCat.status, 409)

    // Create Restaurant
    const restRes = await adminAgent.post('/api/restaurants').send({
      name: 'Harbor Kitchen',
      group: 'Restaurants & Hotels',
      cuisine: 'Coastal Seafood',
      description: 'Fresh catch daily',
      address: '12 Beach Road',
      phone: '+91 98765 00001',
      open: true,
      image: 'https://res.cloudinary.com/demo/image/upload/v1/bytzo/restaurants/harbor.jpg',
      imagePublicId: 'bytzo/restaurants/harbor',
    })
    assert.equal(restRes.status, 201)
    const rest = restRes.body.restaurant
    assert.equal(rest.id, 1)
    assert.equal(rest.address, '12 Beach Road')
    assert.equal(rest.imagePublicId, 'bytzo/restaurants/harbor')

    // Create Food Item
    const foodRes = await adminAgent.post('/api/foods').send({
      shopId: rest.id,
      name: 'Grilled Prawns',
      desc: 'Garlic butter jumbo prawns',
      price: 320,
      qty: 12,
      category: 'Seafood',
      diet: 'nonveg',
      available: true,
      image: 'https://res.cloudinary.com/demo/image/upload/v1/bytzo/foods/prawns.jpg',
      imagePublicId: 'bytzo/foods/prawns',
    })
    assert.equal(foodRes.status, 201)
    const food = foodRes.body.food
    assert.equal(food.price, 320)
    assert.equal(food.qty, 12)
    assert.equal(food.imagePublicId, 'bytzo/foods/prawns')

    // Category cannot be deleted while food item uses it
    const blockCatDel = await adminAgent.delete(`/api/categories/${encodeURIComponent('Seafood')}`)
    assert.equal(blockCatDel.status, 409)

    // Edit category name -> linked food updates automatically
    const updCat = await adminAgent.put(`/api/categories/${catRes.body.category._id}`).send({
      name: 'Coastal Seafood',
    })
    assert.equal(updCat.status, 200)
    const linkedFood = await FoodItem.findOne({ itemId: food.id }).lean()
    assert.equal(linkedFood.categoryName, 'Coastal Seafood')

    // Edit food item & toggle availability -> unavailable food cannot be ordered
    const updFood = await adminAgent.put(`/api/foods/${food.id}`).send({
      name: 'Butter Garlic Prawns',
      price: 350,
      qty: 5,
    })
    assert.equal(updFood.status, 200)
    assert.equal(updFood.body.food.name, 'Butter Garlic Prawns')
    assert.equal(updFood.body.food.price, 350)

    const toggleRes = await adminAgent.patch(`/api/foods/${food.id}/availability`)
    assert.equal(toggleRes.status, 200)
    assert.equal(toggleRes.body.food.available, false)

    const blockedOrder = await customerAgent.post('/api/orders').send({
      cust: 'Fresh Customer',
      custPhone: '9876543219',
      address: '10 Ocean View',
      paymentTab: 'cod',
      lineItems: [{ itemId: food.id, qty: 1 }],
    })
    assert.equal(blockedOrder.status, 400)

    // Re-enable food and place order -> customer checkout works
    await adminAgent.patch(`/api/foods/${food.id}/availability`)
    const okOrder = await customerAgent.post('/api/orders').send({
      cust: 'Fresh Customer',
      custPhone: '9876543219',
      address: '10 Ocean View',
      paymentTab: 'cod',
      lineItems: [{ itemId: food.id, qty: 1 }],
    })
    assert.equal(okOrder.status, 201)
    assert.equal(okOrder.body.order.subtotal, 350)

    // Edit restaurant name -> linked foods stay synced
    const updRest = await adminAgent.put(`/api/restaurants/${rest.id}`).send({
      name: 'Harbor Bistro',
    })
    assert.equal(updRest.status, 200)
    const syncedFood = await FoodItem.findOne({ itemId: food.id }).lean()
    assert.equal(syncedFood.restName, 'Harbor Bistro')

    // Delete restaurant -> associated food items removed; category can now be deleted
    const delRest = await adminAgent.delete(`/api/restaurants/${rest.id}`)
    assert.equal(delRest.status, 200)
    assert.equal(await FoodItem.countDocuments({ restaurant: rest._id }), 0)

    const delCat = await adminAgent.delete(`/api/categories/${catRes.body.category._id}`)
    assert.equal(delCat.status, 200)
  })

  it('validates uploaded image MIME type on /api/upload', async () => {
    const badUpload = await adminAgent
      .post('/api/upload?folder=foods')
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      })
    assert.equal(badUpload.status, 400)
    assert.match(badUpload.body.message, /JPG, JPEG, PNG, and WEBP/i)
  })
})
