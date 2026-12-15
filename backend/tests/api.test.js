import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import bcrypt from 'bcryptjs'
import MongoStore from 'connect-mongo'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../app.js'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import Restaurant from '../models/Restaurant.js'
import User from '../models/User.js'
import { ensureCatalogSeeded } from '../utils/seed.js'

process.env.NODE_ENV = 'test'

let mongod
let app
let adminAgent
let ownerAAgent
let ownerBAgent
let customerAgent

before(async () => {
  mongod = await MongoMemoryServer.create({
    instance: {
      launchTimeout: 60000,
    },
  })
  const uri = mongod.getUri()
  await mongoose.connect(uri)

  await ensureCatalogSeeded()

  const saffron = await Restaurant.findOne({ name: 'Saffron & Sprout Kitchen' })
  const keralaPot = await Restaurant.findOne({ name: 'Kerala Pot' })

  const adminHash = await bcrypt.hash('TestAdmin#2026', 10)
  await User.create({
    name: 'Test Admin',
    username: 'testadmin',
    email: 'admin@test.local',
    passwordHash: adminHash,
    role: 'admin',
  })

  const ownerHash = await bcrypt.hash('TestOwner#2026', 10)
  await User.create({
    name: 'Saffron Owner',
    username: 'saffronowner',
    email: 'owner.a@test.local',
    passwordHash: ownerHash,
    role: 'owner',
    restaurant: saffron._id,
    restaurantName: saffron.name,
    shopId: saffron.shopId,
  })

  await User.create({
    name: 'Kerala Pot Owner',
    username: 'keralaowner',
    email: 'owner.b@test.local',
    passwordHash: ownerHash,
    role: 'owner',
    restaurant: keralaPot._id,
    restaurantName: keralaPot.name,
    shopId: keralaPot.shopId,
  })

  const store = MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: 'sessions',
  })
  app = createApp({ sessionStore: store, sessionSecret: 'test-session-secret-key-123456' })

  adminAgent = request.agent(app)
  ownerAAgent = request.agent(app)
  ownerBAgent = request.agent(app)
  customerAgent = request.agent(app)
})

after(async () => {
  await mongoose.disconnect()
  if (mongod) await mongod.stop()
})

describe('Bytzo MERN Backend Integration Tests', () => {
  it('seeds catalog idempotently without duplicating records', async () => {
    const firstCats = await Category.countDocuments()
    const firstRests = await Restaurant.countDocuments()
    const firstFoods = await FoodItem.countDocuments()

    assert.equal(firstCats, 15)
    assert.equal(firstRests, 33)
    assert.ok(firstFoods > 100)

    await ensureCatalogSeeded()

    assert.equal(await Category.countDocuments(), firstCats)
    assert.equal(await Restaurant.countDocuments(), firstRests)
    assert.equal(await FoodItem.countDocuments(), firstFoods)
  })

  it('registers, persists HTTP-only session (no JWT), logs in by email/phone, and logs out', async () => {
    const unauth = await request(app).get('/api/auth/me')
    assert.equal(unauth.status, 401)

    const reg = await customerAgent.post('/api/auth/register').send({
      name: 'Priya Menon',
      email: 'priya@example.com',
      phone: '9876543210',
      password: 'Password123',
    })
    assert.equal(reg.status, 201)
    assert.equal(reg.body.user.role, 'customer')
    assert.equal(reg.body.user.passwordHash, undefined)
    assert.equal(reg.body.token, undefined)

    const cookies = reg.headers['set-cookie'] || []
    assert.ok(cookies.some((c) => c.startsWith('bytzo.sid=') && c.includes('HttpOnly')))

    // Duplicate registration blocked
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Priya Duplicate',
      email: 'priya@example.com',
      phone: '9876543211',
      password: 'Password123',
    })
    assert.equal(dup.status, 409)

    // Session persistence check
    const me = await customerAgent.get('/api/auth/me')
    assert.equal(me.status, 200)
    assert.equal(me.body.user.email, 'priya@example.com')

    // Logout destroys session
    const out = await customerAgent.post('/api/auth/logout')
    assert.equal(out.status, 200)
    const afterOut = await customerAgent.get('/api/auth/me')
    assert.equal(afterOut.status, 401)

    // Login using phone number
    const loginByPhone = await customerAgent.post('/api/auth/login').send({
      role: 'customer',
      identifier: '9876543210',
      password: 'Password123',
    })
    assert.equal(loginByPhone.status, 200)
    assert.equal(loginByPhone.body.user.email, 'priya@example.com')
  })

  it('enforces role-based access control on admin and owner endpoints', async () => {
    // Customer cannot access admin or owner routes
    const custAdmin = await customerAgent.get('/api/admin/dashboard')
    assert.equal(custAdmin.status, 403)
    const custOwner = await customerAgent.get('/api/owner/dashboard')
    assert.equal(custOwner.status, 403)

    // Login Admin & Owners
    const aLogin = await adminAgent.post('/api/auth/login').send({
      role: 'admin',
      identifier: 'testadmin',
      password: 'TestAdmin#2026',
    })
    assert.equal(aLogin.status, 200)

    const oALogin = await ownerAAgent.post('/api/auth/login').send({
      role: 'owner',
      identifier: 'saffronowner',
      password: 'TestOwner#2026',
    })
    assert.equal(oALogin.status, 200)

    const oBLogin = await ownerBAgent.post('/api/auth/login').send({
      role: 'owner',
      identifier: 'keralaowner',
      password: 'TestOwner#2026',
    })
    assert.equal(oBLogin.status, 200)
  })

  it('computes order totals independently on server, enforces stock/payment rules, and never saves card numbers', async () => {
    const restsRes = await request(app).get('/api/restaurants')
    assert.equal(restsRes.status, 200)
    assert.equal(restsRes.body.restaurants.length, 33)

    // Attempt tampered total & price from browser
    const orderRes = await customerAgent.post('/api/orders').send({
      cust: 'Priya Menon',
      custPhone: '9876543210',
      address: '42 Lavender Park, Apt 4B',
      deliverySpeed: 'standard',
      promoCode: 'BYTZO20',
      tip: 20,
      paymentTab: 'card',
      cardNumber: '4242 4242 4242 4242',
      // Tampered values that server MUST ignore:
      subtotal: 1,
      total: 1,
      lineItems: [{ itemId: '31-1', qty: 1, price: 1 }],
    })
    assert.equal(orderRes.status, 201)
    const ord = orderRes.body.order
    // Authoritative price of 31-1 is 349; BYTZO20 = 69.8 discount; discounted=279.2; gst 5% = 13.96; delivery=30; tip=20 => 343.16
    assert.equal(ord.subtotal, 349)
    assert.equal(ord.discount, 69.8)
    assert.equal(ord.deliveryFee, 30)
    assert.equal(ord.gst, 13.96)
    assert.equal(ord.tip, 20)
    assert.equal(ord.total, 343.16)
    assert.equal(ord.methodLabel, 'Visa / Card •••• 4242')

    // Verify raw MongoDB document has no cardNumber/CVV
    const rawDoc = await Order.findOne({ orderId: ord.id }).lean()
    assert.equal(rawDoc.cardNumber, undefined)
    assert.equal(rawDoc.cardCvv, undefined)

    // Verify stock decremented from 20 -> 19
    const foodDoc = await FoodItem.findOne({ itemId: '31-1' }).lean()
    assert.equal(foodDoc.qty, 19)

    // Verify declined test card fails
    const declineRes = await customerAgent.post('/api/orders').send({
      cust: 'Priya Menon',
      custPhone: '9876543210',
      address: '42 Lavender Park',
      paymentTab: 'card',
      cardNumber: '4000 0000 0000 0002',
      lineItems: [{ itemId: '31-1', qty: 1 }],
    })
    assert.equal(declineRes.status, 400)

    // Verify customer order history includes the placed order
    const myRes = await customerAgent.get('/api/orders/my')
    assert.equal(myRes.status, 200)
    assert.ok(myRes.body.orders.some((o) => o.id === ord.id))
  })

  it('prevents an owner from accessing or modifying another restaurant data', async () => {
    const keralaOrder = await customerAgent.post('/api/orders').send({
      cust: 'Priya Menon',
      custPhone: '9876543210',
      address: '42 Lavender Park',
      paymentTab: 'wallet',
      walletChoice: 'upi',
      walletHandle: 'priya@okaxis',
      lineItems: [{ itemId: '32-1', qty: 1 }],
    })
    assert.equal(keralaOrder.status, 201)
    const kOrderId = keralaOrder.body.order.id

    // Owner A (Saffron) cannot see Kerala Pot's order
    const oAOrders = await ownerAAgent.get('/api/owner/orders')
    assert.equal(oAOrders.status, 200)
    assert.equal(oAOrders.body.orders.some((o) => o.id === kOrderId), false)

    // Owner A cannot update Kerala Pot's order status
    const crossUpdate = await ownerAAgent
      .patch(`/api/orders/${kOrderId}/status`)
      .send({ status: 'prep' })
    assert.equal(crossUpdate.status, 403)

    // Owner A cannot toggle Kerala Pot open/closed (shopId 32)
    const crossToggle = await ownerAAgent.patch('/api/restaurants/32/toggle-open')
    assert.equal(crossToggle.status, 403)

    // Owner B (Kerala Pot) CAN update Kerala Pot's order
    const validUpdate = await ownerBAgent
      .patch(`/api/orders/${kOrderId}/status`)
      .send({ status: 'prep' })
    assert.equal(validUpdate.status, 200)
    assert.equal(validUpdate.body.order.status, 'prep')
  })

  it('supports admin order lifecycle, rider assignment, stock requests, payouts, and refunds', async () => {
    // Owner A submits stock request -> Admin approves -> FoodItem created in DB
    const reqRes = await ownerAAgent.post('/api/owner/requests').send({
      type: 'add',
      name: 'Mango Lassi Special',
      price: 120,
      qty: 15,
      category: 'Juices & Shakes',
    })
    assert.equal(reqRes.status, 201)
    const reqId = reqRes.body.stockRequest.id

    const approveRes = await adminAgent
      .patch(`/api/admin/requests/${reqId}`)
      .send({ decision: 'ok' })
    assert.equal(approveRes.status, 200)
    assert.equal(approveRes.body.food.name, 'Mango Lassi Special')

    // Admin assigns rider to Saffron order and marks delivered
    const saffronOrders = await ownerAAgent.get('/api/owner/orders')
    const orderId = saffronOrders.body.orders[0].id

    const assignRes = await adminAgent
      .patch(`/api/admin/orders/${orderId}/assign-rider`)
      .send({ riderId: 'R-01' })
    assert.equal(assignRes.status, 200)
    assert.equal(assignRes.body.order.status, 'way')
    assert.equal(assignRes.body.rider.status, 'delivering')

    const completeRes = await adminAgent.patch('/api/admin/riders/R-01/complete')
    assert.equal(completeRes.status, 200)
    assert.equal(completeRes.body.order.status, 'done')
    assert.equal(completeRes.body.rider.status, 'available')

    // Owner A requests payout; duplicate request is rejected; Admin marks paid; duplicate mark paid rejected
    const payReq1 = await ownerAAgent.post('/api/owner/payouts')
    assert.equal(payReq1.status, 201)
    const payoutId = payReq1.body.payout.id

    const payReqDup = await ownerAAgent.post('/api/owner/payouts')
    assert.equal(payReqDup.status, 400)

    const payDone = await adminAgent.patch(`/api/admin/payouts/${payoutId}`)
    assert.equal(payDone.status, 200)
    assert.equal(payDone.body.payout.st, 'paid')

    const payDoneDup = await adminAgent.patch(`/api/admin/payouts/${payoutId}`)
    assert.equal(payDoneDup.status, 409)

    // Admin issues refund on delivered prepaid order; duplicate refund blocked
    const refRes = await adminAgent
      .post(`/api/admin/orders/${orderId}/refund`)
      .send({ reason: 'Late delivery' })
    assert.equal(refRes.status, 201)
    assert.equal(refRes.body.order.refunded, true)

    const refDup = await adminAgent
      .post(`/api/admin/orders/${orderId}/refund`)
      .send({ reason: 'Late delivery' })
    assert.equal(refDup.status, 409)
  })
})
