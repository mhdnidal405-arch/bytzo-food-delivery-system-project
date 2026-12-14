/* ==========================================================================
   Bytzo — Payment & Order Page Interactive Logic (Test Mode)
   ========================================================================== */

(() => {
  const ADDON_CATALOG = {
    'mint-lemonade': {
      id: 'mint-lemonade',
      name: 'Mint Lime Fizz',
      note: 'Chilled • 350ml',
      price: 3.5,
      icon: '🍹',
    },
    'truffle-fries': {
      id: 'truffle-fries',
      name: 'Herb Garlic Fries',
      note: 'Crispy • Sea Salt',
      price: 4.75,
      icon: '🍟',
    },
    'matcha-cookie': {
      id: 'matcha-cookie',
      name: 'Matcha White Choc Cookie',
      note: 'Freshly Baked',
      price: 2.95,
      icon: '🍪',
    },
  };

  const SAVED_ADDRESSES = {
    home: '42 Lavender Park, Apt 4B, Greenview',
    office: '880 Tech Hub Plaza, Floor 5, Suite 510',
    custom: '',
  };

  const TRACKER_STAGES = [
    {
      title: 'Order Placed',
      desc: 'Order received and test payment verified by Bytzo.',
      eta: '28 mins',
      headline: 'Order Received by Bytzo!',
      subline: 'Waiting for Saffron & Sprout Kitchen to confirm your items.',
    },
    {
      title: 'Confirmed by Restaurant',
      desc: 'Saffron & Sprout Kitchen accepted your order.',
      eta: '24 mins',
      headline: 'Restaurant Confirmed Your Order!',
      subline: 'Your order is queued in the kitchen and assigned a prep slot.',
    },
    {
      title: 'Preparing Your Food',
      desc: 'Chefs are freshly cooking and packing your meal.',
      eta: '16 mins',
      headline: 'Kitchen Is Preparing Your Meal',
      subline: 'Fresh ingredients are being grilled and packed in eco-containers.',
    },
    {
      title: 'Out for Delivery',
      desc: 'Maya Lin picked up your order and is heading to you.',
      eta: '7 mins',
      headline: 'Your Order Is On The Way!',
      subline: 'Maya Lin is riding via Lavender Ave with your insulated bag.',
    },
    {
      title: 'Delivered',
      desc: 'Order dropped off safely. Enjoy your Bytzo meal!',
      eta: 'Arrived',
      headline: 'Delivered — Enjoy Your Meal!',
      subline: 'Thank you for ordering with Bytzo. Rate your experience anytime.',
    },
  ];

  const state = {
    signedIn: true,
    view: 'checkout', // 'checkout' | 'tracking'
    deliveryFee: 2.99,
    deliverySpeed: 'standard',
    paymentMethod: 'card', // 'card' | 'wallet' | 'cod'
    tip: 2,
    promoCode: '',
    cart: [
      {
        id: 'purple-harvest-bowl',
        name: 'Purple Quinoa Harvest Bowl',
        note: 'Avocado, crispy tofu, lime herb drizzle',
        price: 14.5,
        qty: 1,
        icon: '🥣',
      },
      {
        id: 'herb-pesto-flatbread',
        name: 'Green Pesto Artisan Flatbread',
        note: 'Mozzarella, basil, roasted garlic',
        price: 12.25,
        qty: 1,
        icon: '🫓',
      },
      {
        id: 'avocado-smoothie',
        name: 'Emerald Avocado Matcha Shake',
        note: 'Oat milk • Lightly sweetened',
        price: 5.75,
        qty: 1,
        icon: '🥤',
      },
    ],
    activeOrder: {
      id: '#BTZ-84920',
      txnId: 'TXN_TEST_904812',
      methodLabel: 'Visa •••• 4242',
      paymentBadge: 'PAID (TEST MODE)',
      customer: 'Aarav Rao',
      address: '42 Lavender Park, Apt 4B, Greenview',
      placedAt: 'Today, 2:05 PM',
      stageIndex: 1,
      total: 0,
      items: [],
    },
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function formatMoney(val) {
    return `₹₹{val.toFixed(2)}`;
  }

  function calculateTotals() {
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const serviceFee = state.cart.length > 0 ? 1.49 : 0;

    let effectiveDelivery = state.cart.length > 0 ? state.deliveryFee : 0;
    let discount = 0;

    if (state.promoCode === 'BYTZO20') {
      discount = subtotal * 0.2;
    } else if (state.promoCode === 'FREEDEL') {
      discount = effectiveDelivery;
      effectiveDelivery = 0;
    }

    const taxableBase = Math.max(0, subtotal - (state.promoCode === 'BYTZO20' ? discount : 0));
    const tax = taxableBase * 0.08;
    const tip = state.cart.length > 0 ? state.tip : 0;
    const grandTotal = Math.max(0, taxableBase + effectiveDelivery + serviceFee + tax + tip);

    return {
      subtotal,
      delivery: effectiveDelivery,
      serviceFee,
      tax,
      tip,
      discount,
      grandTotal,
    };
  }

  function renderCart() {
    const cartListEl = ('cartList');
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);

    $('itemCountBadge').textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
    $('stepCartSummary').textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'} selected`;
    if ($('navCartCount')) {
      $('navCartCount').textContent = totalCount;
    }

    if (state.cart.length === 0) {
      cartListEl.innerHTML = `
        <div class="alert-box error" style="margin-top:0">
          <span>Your cart is empty. Add an item below to place an order.</span>
        </div>
      `;
    } else {
      cartListEl.innerHTML = state.cart
        .map(
          (item) => `
          <div class="cart-item">
            <div class="cart-item-left">
              <span class="cart-item-icon">${item.icon}</span>
              <div class="cart-item-info">
                <strong>${item.name}</strong>
                <span>${item.note}</span>
              </div>
            </div>
            <div class="cart-item-right">
              <div class="qty-control">
                <button type="button" class="qty-btn" data-qty-action="dec" data-id="${item.id}" aria-label="Decrease quantity">−</button>
                <span class="qty-value">${item.qty}</span>
                <button type="button" class="qty-btn" data-qty-action="inc" data-id="${item.id}" aria-label="Increase quantity">+</button>
              </div>
              <span class="cart-item-price">${formatMoney(item.price * item.qty)}</span>
            </div>
          </div>
        `
        )
        .join('');
    }

    renderTotals();
  }

  function renderTotals() {
    const totals = calculateTotals();
    $('summarySubtotal').textContent = formatMoney(totals.subtotal);
    $('summaryDelivery').textContent = totals.delivery === 0 ? 'Free' : formatMoney(totals.delivery);
    $('summaryService').textContent = formatMoney(totals.serviceFee);
    $('summaryTax').textContent = formatMoney(totals.tax);
    $('summaryTip').textContent = formatMoney(totals.tip);

    if (totals.discount > 0) {
      $('summaryDiscountRow').classList.remove('hidden');
      $('summaryDiscount').textContent = `-${formatMoney(totals.discount)}`;
    } else {
      $('summaryDiscountRow').classList.add('hidden');
    }

    $('summaryGrandTotal').textContent = formatMoney(totals.grandTotal);

    const payBtn = $('placeOrderBtn');
    payBtn.disabled = state.cart.length === 0;
    const actionText =
      state.paymentMethod === 'cod'
        ? `Place COD Order (${formatMoney(totals.grandTotal)})`
        : `Pay ${formatMoney(totals.grandTotal)} & Place Order`;
    payBtn.innerHTML = `<span>${actionText}</span>`;
  }

  function syncNavIndicator(animate) {
    const nav = $('bytzoNav');
    const ind = $('navInd');
    if (!nav || !ind) return;
    const activeEl = nav.querySelector('.nav-pill.active');
    if (!activeEl) {
      ind.style.opacity = '0';
      return;
    }
    nav.classList.add('has-ind');
    ind.style.opacity = '1';
    ind.classList.toggle('ready', Boolean(animate));
    ind.style.width = `${activeEl.offsetWidth}px`;
    ind.style.height = `${activeEl.offsetHeight}px`;
    ind.style.transform = `translate3d(${activeEl.offsetLeft}px, ${activeEl.offsetTop}px, 0)`;
  }

  function switchView(targetView) {
    state.view = targetView;
    const isCheckout = targetView === 'checkout';

    $('checkoutView').classList.toggle('hidden', !isCheckout);
    $('trackingView').classList.toggle('hidden', isCheckout);

    $('tabCheckoutView').classList.toggle('active', isCheckout);
    $('tabTrackingView').classList.toggle('active', !isCheckout);
    $('navCheckoutBtn').classList.toggle('active', isCheckout);
    $('navTrackingBtn').classList.toggle('active', !isCheckout);
    syncNavIndicator(true);

    if (!isCheckout) {
      $('stepCard2').classList.remove('active');
      $('stepCard2').classList.add('completed');
      $('stepCard2').querySelector('.step-num').textContent = '✓';

      $('stepCard3').classList.remove('active');
      $('stepCard3').classList.add('completed');
      $('stepCard3').querySelector('.step-num').textContent = '✓';

      $('stepCard4').classList.add('active');
      $('stepTrackSummary').textContent = TRACKER_STAGES[state.activeOrder.stageIndex].title;
      renderTrackingView();
    } else {
      $('stepCard2').classList.add('active');
      $('stepCard2').classList.remove('completed');
      $('stepCard2').querySelector('.step-num').textContent = '2';

      $('stepCard3').classList.add('active');
      $('stepCard3').classList.remove('completed');
      $('stepCard3').querySelector('.step-num').textContent = '3';

      $('stepCard4').classList.remove('active');
      $('stepTrackSummary').textContent = 'Awaiting order';
    }
  }

  function renderTrackingView() {
    const order = state.activeOrder;
    const stage = TRACKER_STAGES[order.stageIndex];

    $('trackOrderId').textContent = order.id;
    $('trackPaymentBadge').textContent = order.paymentBadge;
    $('trackHeadline').textContent = stage.headline;
    $('trackSubline').textContent = stage.subline;
    $('trackEta').textContent = stage.eta;
    $('trackStageBadge').textContent = `Stage ${order.stageIndex + 1} of ${TRACKER_STAGES.length}`;
    $('stepTrackSummary').textContent = stage.title;

    const times = ['2:05 PM', '2:06 PM', '2:11 PM', '2:22 PM', '2:31 PM'];
    $('trackerSteps').innerHTML = TRACKER_STAGES.map((st, idx) => {
      let cls = 'tracker-step';
      let icon = idx + 1;
      if (idx < order.stageIndex) {
        cls += ' done';
        icon = '✓';
      } else if (idx === order.stageIndex) {
        cls += order.stageIndex === TRACKER_STAGES.length - 1 ? ' done' : ' current';
        icon = order.stageIndex === TRACKER_STAGES.length - 1 ? '✓' : '●';
      }
      const timeLabel = idx <= order.stageIndex ? times[idx] || 'Now' : 'Pending';
      return `
        <div class="${cls}">
          <span class="tracker-dot">${icon}</span>
          <div class="tracker-content">
            <strong>${st.title}</strong>
            <span>${st.desc}</span>
          </div>
          <span class="tracker-time">${timeLabel}</span>
        </div>
      `;
    }).join('');

    $('courierCard').classList.toggle('hidden', order.stageIndex < 2);

    const advanceBtn = $('advanceStatusBtn');
    if (order.stageIndex >= TRACKER_STAGES.length - 1) {
      advanceBtn.disabled = true;
      advanceBtn.textContent = '✓ Order Delivered';
    } else {
      advanceBtn.disabled = false;
      advanceBtn.textContent = '▶ Simulate Next Order Stage';
    }

    // Receipt details
    $('receiptTxnId').textContent = order.txnId;
    $('receiptMethod').textContent = order.methodLabel;
    $('receiptCustomer').textContent = order.customer;
    $('receiptTime').textContent = order.placedAt;
    $('receiptAddress').textContent = order.address;

    const itemsToRender = order.items.length > 0 ? order.items : state.cart;
    const displayTotal = order.total > 0 ? order.total : calculateTotals().grandTotal;

    $('receiptItemsList').innerHTML = itemsToRender
      .map(
        (item) => `
        <div class="total-line">
          <span>${item.qty} × ${item.name}</span>
          <span>${formatMoney(item.price * item.qty)}</span>
        </div>
      `
      )
      .join('');
    $('receiptTotal').textContent = formatMoney(displayTotal);
  }

  function showPaymentError(msg) {
    $('paymentAlertText').textContent = msg;
    $('paymentAlert').classList.remove('hidden');
  }

  function hidePaymentError() {
    $('paymentAlert').classList.add('hidden');
  }

  function formatCardNumberInput(value) {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  }

  function handlePlaceOrder() {
    hidePaymentError();

    if (state.cart.length === 0) {
      showPaymentError('Please add at least one food item to your cart before ordering.');
      return;
    }

    const name = $('customerName').value.trim();
    const phone = $('customerPhone').value.trim();
    const address = $('streetAddress').value.trim();

    if (!name || !phone || !address) {
      showPaymentError('Please complete your name, phone number, and delivery street address.');
      return;
    }

    let methodLabel = 'Bytzo Test Wallet';
    let paymentBadge = 'PAID (TEST MODE)';

    if (state.paymentMethod === 'card') {
      const cardDigits = $('cardNumber').value.replace(/\s+/g, '');
      const expiry = $('cardExpiry').value.trim();
      const cvc = $('cardCvc').value.trim();

      if (cardDigits.length < 12 || !expiry || cvc.length < 3) {
        showPaymentError('Please enter valid test card details (or click a Quick Fill Test Card above).');
        return;
      }

      if (cardDigits.endsWith('0002')) {
        $('processingModal').classList.remove('hidden');
        $('processingModalSub').textContent = 'Testing declined card scenario (•••• 0002)...';
        setTimeout(() => {
          $('processingModal').classList.add('hidden');
          showPaymentError(
            'Test Card Declined (•••• 0002): Insufficient sandbox funds. Try Test Visa •••• 4242 or Wallet.'
          );
        }, 900);
        return;
      }

      const last4 = cardDigits.slice(-4);
      const brand = cardDigits.startsWith('5') ? 'Mastercard' : 'Visa';
      methodLabel = `${brand} •••• ${last4}`;
    } else if (state.paymentMethod === 'wallet') {
      const upi = $('testUpiId').value.trim() || 'bytzo-wallet';
      methodLabel = `Wallet (${upi})`;
    } else {
      methodLabel = 'Cash on Delivery';
      paymentBadge = 'COD • PAY AT DOOR';
    }

    const totals = calculateTotals();
    $('processingModal').classList.remove('hidden');
    $('processingModalSub').textContent =
      state.paymentMethod === 'cod'
        ? 'Sending order directly to Saffron & Sprout Kitchen...'
        : 'Authorizing with Bytzo Test Payment Gateway...';

    setTimeout(() => {
      $('processingModal').classList.add('hidden');
      const randomOrderNum = Math.floor(10000 + Math.random() * 89999);
      const randomTxn = Math.floor(100000 + Math.random() * 899999);
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      state.activeOrder = {
        id: `#BTZ-${randomOrderNum}`,
        txnId: state.paymentMethod === 'cod' ? `COD_${randomTxn}` : `TXN_TEST_${randomTxn}`,
        methodLabel,
        paymentBadge,
        customer: name,
        address,
        placedAt: `Today, ${nowTime}`,
        stageIndex: 1,
        total: totals.grandTotal,
        items: state.cart.map((item) => ({ ...item })),
      };

      switchView('tracking');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 1000);
  }

  // Event Listeners
  function initEvents() {
    // Cart qty buttons
    $('cartList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qty-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.qtyAction;
      const item = state.cart.find((c) => c.id === id);
      if (!item) return;

      if (action === 'inc') {
        item.qty += 1;
      } else if (action === 'dec') {
        item.qty -= 1;
        if (item.qty <= 0) {
          state.cart = state.cart.filter((c) => c.id !== id);
        }
      }
      renderCart();
    });

    // Quick Add-ons
    document.querySelectorAll('[data-addon-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const addon = ADDON_CATALOG[btn.dataset.addonId];
        if (!addon) return;
        const existing = state.cart.find((c) => c.id === addon.id);
        if (existing) {
          existing.qty += 1;
        } else {
          state.cart.push({ ...addon, qty: 1 });
        }
        renderCart();
      });
    });

    // Saved Address Selection
    $('addressTiles').addEventListener('click', (e) => {
      const tile = e.target.closest('[data-address]');
      if (!tile) return;
      document.querySelectorAll('#addressTiles .select-tile').forEach((t) => t.classList.remove('selected'));
      tile.classList.add('selected');

      const key = tile.dataset.address;
      if (key !== 'custom') {
        $('streetAddress').value = SAVED_ADDRESSES[key];
      } else {
        $('streetAddress').value = '';
        $('streetAddress').focus();
      }
    });

    // Delivery Speed Selection
    $('deliverySpeedTiles').addEventListener('click', (e) => {
      const tile = e.target.closest('[data-speed]');
      if (!tile) return;
      document
        .querySelectorAll('#deliverySpeedTiles .select-tile')
        .forEach((t) => t.classList.remove('selected'));
      tile.classList.add('selected');
      state.deliverySpeed = tile.dataset.speed;
      state.deliveryFee = parseFloat(tile.dataset.fee);
      renderTotals();
    });

    // Payment Method Tabs
    document.querySelectorAll('.payment-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.payment-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.paymentMethod = tab.dataset.method;

        $('panelCard').classList.toggle('hidden', state.paymentMethod !== 'card');
        $('panelWallet').classList.toggle('hidden', state.paymentMethod !== 'wallet');
        $('panelCod').classList.toggle('hidden', state.paymentMethod !== 'cod');
        hidePaymentError();
        renderTotals();
      });
    });

    // Test Card Presets
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        // Switch to card method automatically
        document.querySelector('.payment-tab[data-method="card"]').click();
        const preset = btn.dataset.preset;
        if (preset === 'visa') {
          $('cardNumber').value = '4242 4242 4242 4242';
          $('cardExpiry').value = '12/28';
          $('cardCvc').value = '424';
        } else if (preset === 'mastercard') {
          $('cardNumber').value = '5555 5555 5555 4444';
          $('cardExpiry').value = '09/29';
          $('cardCvc').value = '555';
        } else if (preset === 'decline') {
          $('cardNumber').value = '4000 0000 0000 0002';
          $('cardExpiry').value = '04/27';
          $('cardCvc').value = '002';
        }
        hidePaymentError();
      });
    });

    // Card Number Formatting
    $('cardNumber').addEventListener('input', (e) => {
      e.target.value = formatCardNumberInput(e.target.value);
    });

    // Tip Pills
    $('tipPills').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-tip]');
      if (!pill) return;
      document.querySelectorAll('#tipPills .tip-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.tip = parseFloat(pill.dataset.tip);
      renderTotals();
    });

    // Promo Code
    function applyPromo(rawCode) {
      const code = rawCode.trim().toUpperCase();
      const feedback = $('promoFeedback');
      const feedbackText = $('promoFeedbackText');
      $('promoInput').value = code;

      if (code === 'BYTZO20' || code === 'FREEDEL') {
        state.promoCode = code;
        feedback.className = 'alert-box success';
        feedbackText.textContent =
          code === 'BYTZO20'
            ? 'Code BYTZO20 applied: 20% off your food subtotal!'
            : 'Code FREEDEL applied: Free delivery unlocked!';
      } else if (!code) {
        state.promoCode = '';
        feedback.classList.add('hidden');
      } else {
        state.promoCode = '';
        feedback.className = 'alert-box error';
        feedbackText.textContent = `Promo code "${code}" is invalid. Try BYTZO20 or FREEDEL.`;
      }
      renderTotals();
    }

    $('applyPromoBtn').addEventListener('click', () => applyPromo($('promoInput').value));
    document.querySelectorAll('.promo-chip').forEach((chip) => {
      chip.addEventListener('click', () => applyPromo(chip.dataset.code));
    });

    // View Switching
    $('tabCheckoutView').addEventListener('click', () => switchView('checkout'));
    $('tabTrackingView').addEventListener('click', () => switchView('tracking'));
    $('navCheckoutBtn').addEventListener('click', () => switchView('checkout'));
    $('navTrackingBtn').addEventListener('click', () => switchView('tracking'));

    // Place Order
    $('placeOrderBtn').addEventListener('click', handlePlaceOrder);
    $('dismissAlertBtn').addEventListener('click', hidePaymentError);

    // Tracking controls
    $('advanceStatusBtn').addEventListener('click', () => {
      if (state.activeOrder.stageIndex < TRACKER_STAGES.length - 1) {
        state.activeOrder.stageIndex += 1;
        renderTrackingView();
      }
    });

    $('newOrderBtn').addEventListener('click', () => switchView('checkout'));

    $('pingCourierBtn').addEventListener('click', () => {
      alert('Demo Message Sent to Rider Maya Lin: "Hi Maya, please ring the lobby bell on arrival!"');
    });

    // Customer Sign-in / Guest Toggle
    $('customerToggleBtn').addEventListener('click', () => {
      state.signedIn = !state.signedIn;
      if (state.signedIn) {
        $('customerAvatar').textContent = 'AR';
        $('customerChipLabel').textContent = 'Aarav (Signed in)';
        $('accountStatusBadge').textContent = 'Verified Customer';
        $('customerName').value = 'Aarav Rao';
        $('customerEmail').value = 'aarav.rao@bytzo.demo';
      } else {
        $('customerAvatar').textContent = 'G';
        $('customerChipLabel').textContent = 'Sign in / Register';
        $('accountStatusBadge').textContent = 'Guest Mode';
        $('customerName').value = '';
        $('customerEmail').value = '';
      }
    });

    // Navbar Cart Shortcut
    if ($('navCartBtn')) {
      $('navCartBtn').addEventListener('click', () => {
        switchView('checkout');
        const cartEl = $('cartList');
        if (cartEl) {
          cartEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }

    // Navbar Search Bar
    if ($('navSearchForm')) {
      $('navSearchForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const q = ($('navSearchInput')?.value || '').trim();
        if (!q) return;
        const match = Object.values(ADDON_CATALOG).find((a) =>
          a.name.toLowerCase().includes(q.toLowerCase())
        );
        if (match) {
          switchView('checkout');
          const addonBtn = document.querySelector(`[data-addon-id="${match.id}"]`);
          if (addonBtn) addonBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        alert(`Searching Bytzo restaurants and dishes for "${q}" is available on the Restaurants & Categories pages.`);
      });
    }

    // Top Nav Placeholder Portals
    document.querySelectorAll('[data-portal-msg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.portalMsg;
        alert(
          `Bytzo "${name}" is part of the 9-module platform plan.\nYou are currently viewing Module 4–7: Cart, Online Ordering, Test Payment, and Order Tracking.`
        );
      });
    });
  }

  // Init
  initEvents();
  renderCart();
  syncNavIndicator(false);
  window.addEventListener('resize', () => syncNavIndicator(false));
})();
