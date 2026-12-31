// Seed data for immediate out-of-the-box demo & offline resilience

function hoursAgoISO(hours, minsOffset = 0) {
  const d = new Date(Date.now() - (hours * 60 + minsOffset) * 60 * 1000);
  return d.toISOString();
}

export function createSeedState() {
  const inventory = [
    { id: 'INV-1', name: 'Chicken (Boneless)', category: 'Meat', stock: 14.5, minStock: 6, unit: 'kg', unitCost: 260, supplierName: 'FreshFarm Poultry', supplierEmail: 'orders@freshfarm.example', supplierPhone: '+91 98111 22334', lastUpdated: hoursAgoISO(3) },
    { id: 'INV-2', name: 'Paneer (Fresh Malai)', category: 'Dairy', stock: 3.2, minStock: 4, unit: 'kg', unitCost: 340, supplierName: 'Nandini Dairy Supply', supplierEmail: 'supply@nandinidairy.example', supplierPhone: '+91 98222 33445', lastUpdated: hoursAgoISO(2) },
    { id: 'INV-3', name: 'Basmati Rice (Aged)', category: 'Dry Goods', stock: 22, minStock: 10, unit: 'kg', unitCost: 110, supplierName: 'Deccan Grains', supplierEmail: 'billing@deccangrains.example', supplierPhone: '+91 98333 44556', lastUpdated: hoursAgoISO(10) },
    { id: 'INV-4', name: 'Tomatoes (Hybrid)', category: 'Produce', stock: 9.5, minStock: 8, unit: 'kg', unitCost: 42, supplierName: 'Kisan Mandi Fresh', supplierEmail: 'mandi@kisanfresh.example', supplierPhone: '+91 98444 55667', lastUpdated: hoursAgoISO(4) },
    { id: 'INV-5', name: 'Onions (Red)', category: 'Produce', stock: 18, minStock: 10, unit: 'kg', unitCost: 36, supplierName: 'Kisan Mandi Fresh', supplierEmail: 'mandi@kisanfresh.example', supplierPhone: '+91 98444 55667', lastUpdated: hoursAgoISO(4) },
    { id: 'INV-6', name: 'Cooking Butter (Unsalted)', category: 'Dairy', stock: 1.4, minStock: 3, unit: 'kg', unitCost: 520, supplierName: 'Nandini Dairy Supply', supplierEmail: 'supply@nandinidairy.example', supplierPhone: '+91 98222 33445', lastUpdated: hoursAgoISO(1) },
    { id: 'INV-7', name: 'Fresh Cream', category: 'Dairy', stock: 2.8, minStock: 3, unit: 'L', unitCost: 230, supplierName: 'Nandini Dairy Supply', supplierEmail: 'supply@nandinidairy.example', supplierPhone: '+91 98222 33445', lastUpdated: hoursAgoISO(2) },
    { id: 'INV-8', name: 'Wheat Flour (Atta/Maida)', category: 'Dry Goods', stock: 24, minStock: 10, unit: 'kg', unitCost: 48, supplierName: 'Deccan Grains', supplierEmail: 'billing@deccangrains.example', supplierPhone: '+91 98333 44556', lastUpdated: hoursAgoISO(12) },
    { id: 'INV-9', name: 'Mutton (Bone-in)', category: 'Meat', stock: 4.5, minStock: 4, unit: 'kg', unitCost: 720, supplierName: 'FreshFarm Poultry', supplierEmail: 'orders@freshfarm.example', supplierPhone: '+91 98111 22334', lastUpdated: hoursAgoISO(5) },
    { id: 'INV-10', name: 'Spice Blend (Garam/Tandoor)', category: 'Spices', stock: 3.1, minStock: 1.5, unit: 'kg', unitCost: 480, supplierName: 'Malabar Spices Co', supplierEmail: 'sales@malabarspices.example', supplierPhone: '+91 98555 66778', lastUpdated: hoursAgoISO(24) },
    { id: 'INV-11', name: 'Curd / Hung Yogurt', category: 'Dairy', stock: 5.5, minStock: 4, unit: 'kg', unitCost: 90, supplierName: 'Nandini Dairy Supply', supplierEmail: 'supply@nandinidairy.example', supplierPhone: '+91 98222 33445', lastUpdated: hoursAgoISO(3) },
    { id: 'INV-12', name: 'Black Lentils (Urad Dal)', category: 'Dry Goods', stock: 8.5, minStock: 4, unit: 'kg', unitCost: 135, supplierName: 'Deccan Grains', supplierEmail: 'billing@deccangrains.example', supplierPhone: '+91 98333 44556', lastUpdated: hoursAgoISO(14) },
    { id: 'INV-13', name: 'Mango Pulp (Alphonso)', category: 'Beverages', stock: 1.8, minStock: 3, unit: 'L', unitCost: 290, supplierName: 'Metro HoReCa', supplierEmail: 'orders@metrohoreca.example', supplierPhone: '+91 98666 77889', lastUpdated: hoursAgoISO(6) },
    { id: 'INV-14', name: 'Mint & Lime Mix', category: 'Beverages', stock: 4.2, minStock: 2, unit: 'L', unitCost: 120, supplierName: 'Metro HoReCa', supplierEmail: 'orders@metrohoreca.example', supplierPhone: '+91 98666 77889', lastUpdated: hoursAgoISO(3) },
    { id: 'INV-15', name: 'Cooking Oil (Sunflower)', category: 'Dry Goods', stock: 11, minStock: 8, unit: 'L', unitCost: 145, supplierName: 'Deccan Grains', supplierEmail: 'billing@deccangrains.example', supplierPhone: '+91 98333 44556', lastUpdated: hoursAgoISO(16) },
    { id: 'INV-16', name: 'Milk & Khoya', category: 'Dairy', stock: 6.2, minStock: 4, unit: 'L', unitCost: 78, supplierName: 'Nandini Dairy Supply', supplierEmail: 'supply@nandinidairy.example', supplierPhone: '+91 98222 33445', lastUpdated: hoursAgoISO(5) }
  ];

  const menu = [
    { id: 'M-1', name: 'Paneer Tikka Charcoal', category: 'Starters', station: 'Tandoor & Grill', price: 290, gstPercent: 5, veg: true, available: true, description: 'Smoky cottage cheese cubes marinated in hung curd & ajwain.', recipe: [{ ingredientId: 'INV-2', qty: 0.2 }, { ingredientId: 'INV-11', qty: 0.08 }, { ingredientId: 'INV-10', qty: 0.02 }] },
    { id: 'M-2', name: 'Tandoori Chicken (Half)', category: 'Starters', station: 'Tandoor & Grill', price: 360, gstPercent: 5, veg: false, available: true, description: 'Char-grilled spring chicken in Kashmiri chilli marinade.', recipe: [{ ingredientId: 'INV-1', qty: 0.35 }, { ingredientId: 'INV-11', qty: 0.1 }, { ingredientId: 'INV-10', qty: 0.03 }] },
    { id: 'M-3', name: 'Crispy Corn Pepper', category: 'Starters', station: 'Main Kitchen', price: 220, gstPercent: 5, veg: true, available: true, description: 'Golden sweet corn tossed with cracked pepper and spring onion.', recipe: [{ ingredientId: 'INV-15', qty: 0.06 }, { ingredientId: 'INV-5', qty: 0.05 }] },
    { id: 'M-4', name: 'Malai Chicken Seekh', category: 'Starters', station: 'Tandoor & Grill', price: 340, gstPercent: 5, veg: false, available: true, description: 'Juicy minced chicken skewers finished with cream & herbs.', recipe: [{ ingredientId: 'INV-1', qty: 0.24 }, { ingredientId: 'INV-7', qty: 0.05 }, { ingredientId: 'INV-10', qty: 0.02 }] },

    { id: 'M-5', name: 'Butter Chicken Masala', category: 'Curries', station: 'Main Kitchen', price: 380, gstPercent: 5, veg: false, available: true, description: 'Classic velvety tomato-cashew gravy with smoky tikka chicken.', recipe: [{ ingredientId: 'INV-1', qty: 0.25 }, { ingredientId: 'INV-4', qty: 0.22 }, { ingredientId: 'INV-6', qty: 0.05 }, { ingredientId: 'INV-7', qty: 0.06 }] },
    { id: 'M-6', name: 'Paneer Butter Masala', category: 'Curries', station: 'Main Kitchen', price: 320, gstPercent: 5, veg: true, available: true, description: 'Soft malai paneer simmered in rich makhani gravy.', recipe: [{ ingredientId: 'INV-2', qty: 0.2 }, { ingredientId: 'INV-4', qty: 0.2 }, { ingredientId: 'INV-6', qty: 0.04 }, { ingredientId: 'INV-7', qty: 0.05 }] },
    { id: 'M-7', name: 'Dal Makhani (24h)', category: 'Curries', station: 'Main Kitchen', price: 270, gstPercent: 5, veg: true, available: true, description: 'Slow-cooked black urad lentils finished with cultured butter.', recipe: [{ ingredientId: 'INV-12', qty: 0.14 }, { ingredientId: 'INV-6', qty: 0.05 }, { ingredientId: 'INV-7', qty: 0.05 }] },
    { id: 'M-8', name: 'Mutton Rogan Josh', category: 'Curries', station: 'Main Kitchen', price: 480, gstPercent: 5, veg: false, available: true, description: 'Kashmiri braised mutton aromatic with fennel and saffron.', recipe: [{ ingredientId: 'INV-9', qty: 0.26 }, { ingredientId: 'INV-5', qty: 0.15 }, { ingredientId: 'INV-10', qty: 0.03 }] },
    { id: 'M-9', name: 'Kadhai Veg Subzi', category: 'Curries', station: 'Main Kitchen', price: 260, gstPercent: 5, veg: true, available: true, description: 'Seasonal veggies tossed with freshly pounded coriander seeds.', recipe: [{ ingredientId: 'INV-4', qty: 0.12 }, { ingredientId: 'INV-5', qty: 0.12 }, { ingredientId: 'INV-10', qty: 0.02 }] },

    { id: 'M-10', name: 'Hyderabadi Chicken Biryani', category: 'Biryani & Rice', station: 'Main Kitchen', price: 350, gstPercent: 5, veg: false, available: true, description: 'Dum-sealed aged basmati rice layered with spiced chicken.', recipe: [{ ingredientId: 'INV-3', qty: 0.18 }, { ingredientId: 'INV-1', qty: 0.22 }, { ingredientId: 'INV-11', qty: 0.08 }, { ingredientId: 'INV-5', qty: 0.08 }] },
    { id: 'M-11', name: 'Subz Dum Biryani', category: 'Biryani & Rice', station: 'Main Kitchen', price: 290, gstPercent: 5, veg: true, available: true, description: 'Fragrant saffron basmati layered with marinated vegetables & paneer.', recipe: [{ ingredientId: 'INV-3', qty: 0.18 }, { ingredientId: 'INV-2', qty: 0.08 }, { ingredientId: 'INV-11', qty: 0.07 }] },
    { id: 'M-12', name: 'Jeera Basmati Rice', category: 'Biryani & Rice', station: 'Main Kitchen', price: 180, gstPercent: 5, veg: true, available: true, description: 'Steamed long-grain basmati tempered with cumin & ghee.', recipe: [{ ingredientId: 'INV-3', qty: 0.16 }, { ingredientId: 'INV-6', qty: 0.015 }] },

    { id: 'M-13', name: 'Garlic Butter Naan', category: 'Breads', station: 'Tandoor & Grill', price: 75, gstPercent: 5, veg: true, available: true, description: 'Clay-oven flatbread brushed with roasted garlic butter.', recipe: [{ ingredientId: 'INV-8', qty: 0.1 }, { ingredientId: 'INV-6', qty: 0.015 }] },
    { id: 'M-14', name: 'Tandoori Roti', category: 'Breads', station: 'Tandoor & Grill', price: 40, gstPercent: 5, veg: true, available: true, description: 'Whole wheat crisped roti from the hot tandoor.', recipe: [{ ingredientId: 'INV-8', qty: 0.08 }] },
    { id: 'M-15', name: 'Laccha Paratha', category: 'Breads', station: 'Tandoor & Grill', price: 70, gstPercent: 5, veg: true, available: true, description: 'Flaky multi-layered whole wheat flatbread.', recipe: [{ ingredientId: 'INV-8', qty: 0.11 }, { ingredientId: 'INV-6', qty: 0.02 }] },

    { id: 'M-16', name: 'Alphonso Mango Lassi', category: 'Beverages', station: 'Bar & Drinks', price: 140, gstPercent: 5, veg: true, available: true, description: 'Chilled churned yogurt blended with Ratnagiri mango pulp.', recipe: [{ ingredientId: 'INV-11', qty: 0.18 }, { ingredientId: 'INV-13', qty: 0.1 }] },
    { id: 'M-17', name: 'Fresh Lime Mint Cooler', category: 'Beverages', station: 'Bar & Drinks', price: 110, gstPercent: 5, veg: true, available: true, description: 'Sparkling nimbu pani crushed with fresh pudina leaves.', recipe: [{ ingredientId: 'INV-14', qty: 0.12 }] },
    { id: 'M-18', name: 'Masala Chai Kulhad', category: 'Beverages', station: 'Bar & Drinks', price: 65, gstPercent: 5, veg: true, available: true, description: 'Ginger-cardamom milk tea served piping hot.', recipe: [{ ingredientId: 'INV-16', qty: 0.15 }] },

    { id: 'M-19', name: 'Warm Gulab Jamun (2pc)', category: 'Desserts', station: 'Desserts', price: 120, gstPercent: 5, veg: true, available: true, description: 'House-made khoya dumplings in cardamom rose syrup.', recipe: [{ ingredientId: 'INV-16', qty: 0.14 }] },
    { id: 'M-20', name: 'Kesar Rasmalai', category: 'Desserts', station: 'Desserts', price: 160, gstPercent: 5, veg: true, available: false, description: 'Delicate chenna discs steeped in saffron pistachio milk.', recipe: [{ ingredientId: 'INV-16', qty: 0.2 }, { ingredientId: 'INV-2', qty: 0.06 }] }
  ];

  const tables = [
    { id: 'T-1', name: 'T-01', section: 'Main Hall', seats: 2, status: 'Available', currentOrderId: '' },
    { id: 'T-2', name: 'T-02', section: 'Main Hall', seats: 4, status: 'Occupied', currentOrderId: 'ORD-1006' },
    { id: 'T-3', name: 'T-03', section: 'Main Hall', seats: 4, status: 'Available', currentOrderId: '' },
    { id: 'T-4', name: 'T-04', section: 'Main Hall', seats: 6, status: 'Occupied', currentOrderId: 'ORD-1007' },
    { id: 'T-5', name: 'T-05', section: 'Main Hall', seats: 4, status: 'Reserved', currentOrderId: '' },
    { id: 'T-6', name: 'T-06', section: 'Main Hall', seats: 2, status: 'Available', currentOrderId: '' },
    { id: 'T-7', name: 'P-01', section: 'Garden Patio', seats: 4, status: 'Occupied', currentOrderId: 'ORD-1008' },
    { id: 'T-8', name: 'P-02', section: 'Garden Patio', seats: 4, status: 'Available', currentOrderId: '' },
    { id: 'T-9', name: 'P-03', section: 'Garden Patio', seats: 6, status: 'Available', currentOrderId: '' },
    { id: 'T-10', name: 'VIP-1', section: 'Private Dining', seats: 8, status: 'Reserved', currentOrderId: '' }
  ];

  const staff = [
    { id: 'ST-1', name: 'Aarav Mehta', role: 'Owner', shift: 'Full Day', phone: '+91 98765 00001', email: 'aarav@rasoiflow.example', checkedIn: true, lastCheckIn: hoursAgoISO(6), dailyRate: 0 },
    { id: 'ST-2', name: 'Priya Nair', role: 'Manager', shift: 'Morning (10–6)', phone: '+91 98765 00002', email: 'priya@rasoiflow.example', checkedIn: true, lastCheckIn: hoursAgoISO(5), dailyRate: 1200 },
    { id: 'ST-3', name: 'Vikram Singh', role: 'Chef', shift: 'Full Day', phone: '+91 98765 00003', email: 'vikram@rasoiflow.example', checkedIn: true, lastCheckIn: hoursAgoISO(5, 20), dailyRate: 1400 },
    { id: 'ST-4', name: 'Suresh Yadav', role: 'Chef', shift: 'Evening (4–12)', phone: '+91 98765 00004', email: 'suresh@rasoiflow.example', checkedIn: false, lastCheckIn: hoursAgoISO(26), dailyRate: 950 },
    { id: 'ST-5', name: 'Neha Verma', role: 'Cashier', shift: 'Morning (10–6)', phone: '+91 98765 00005', email: 'neha@rasoiflow.example', checkedIn: true, lastCheckIn: hoursAgoISO(4, 30), dailyRate: 750 },
    { id: 'ST-6', name: 'Rohan Das', role: 'Waiter', shift: 'Full Day', phone: '+91 98765 00006', email: 'rohan@rasoiflow.example', checkedIn: true, lastCheckIn: hoursAgoISO(4), dailyRate: 600 },
    { id: 'ST-7', name: 'Karan Joshi', role: 'Waiter', shift: 'Evening (4–12)', phone: '+91 98765 00007', email: 'karan@rasoiflow.example', checkedIn: false, lastCheckIn: hoursAgoISO(25), dailyRate: 600 }
  ];

  const orders = [
    {
      id: 'ORD-1001', orderNumber: '#1001', createdAt: hoursAgoISO(4, 15), type: 'Dine-In', tableId: 'T-1', tableName: 'T-01',
      customerName: 'Ananya Rao', customerEmail: 'ananya.rao@example.com', customerPhone: '+91 99001 11223',
      items: [
        { menuId: 'M-5', name: 'Butter Chicken Masala', station: 'Main Kitchen', price: 380, qty: 1, notes: 'Less spicy' },
        { menuId: 'M-13', name: 'Garlic Butter Naan', station: 'Tandoor & Grill', price: 75, qty: 2, notes: '' },
        { menuId: 'M-16', name: 'Alphonso Mango Lassi', station: 'Bar & Drinks', price: 140, qty: 1, notes: '' }
      ],
      subtotal: 670, discount: 0, gst: 33.5, total: 703.5, paymentMode: 'UPI', status: 'Paid', notes: '',
      readyAt: hoursAgoISO(3, 58), paidAt: hoursAgoISO(3, 30), receiptSent: true, feedbackSent: true
    },
    {
      id: 'ORD-1002', orderNumber: '#1002', createdAt: hoursAgoISO(3, 20), type: 'Takeaway', tableId: '', tableName: '',
      customerName: 'Rishi Kapoor', customerEmail: 'rishi.k@example.com', customerPhone: '+91 99001 22334',
      items: [
        { menuId: 'M-10', name: 'Hyderabadi Chicken Biryani', station: 'Main Kitchen', price: 350, qty: 2, notes: 'Extra raita' },
        { menuId: 'M-19', name: 'Warm Gulab Jamun (2pc)', station: 'Desserts', price: 120, qty: 1, notes: '' }
      ],
      subtotal: 820, discount: 50, gst: 38.5, total: 808.5, paymentMode: 'Card', status: 'Paid', notes: 'Cutlery included',
      readyAt: hoursAgoISO(3, 5), paidAt: hoursAgoISO(3, 2), receiptSent: true, feedbackSent: false
    },
    {
      id: 'ORD-1003', orderNumber: '#1003', createdAt: hoursAgoISO(2, 40), type: 'Dine-In', tableId: 'T-3', tableName: 'T-03',
      customerName: 'Meera Iyer', customerEmail: 'meera.iyer@example.com', customerPhone: '+91 99001 33445',
      items: [
        { menuId: 'M-1', name: 'Paneer Tikka Charcoal', station: 'Tandoor & Grill', price: 290, qty: 1, notes: '' },
        { menuId: 'M-7', name: 'Dal Makhani (24h)', station: 'Main Kitchen', price: 270, qty: 1, notes: '' },
        { menuId: 'M-15', name: 'Laccha Paratha', station: 'Tandoor & Grill', price: 70, qty: 3, notes: 'Crisp' }
      ],
      subtotal: 770, discount: 0, gst: 38.5, total: 808.5, paymentMode: 'Cash', status: 'Paid', notes: '',
      readyAt: hoursAgoISO(2, 22), paidAt: hoursAgoISO(1, 55), receiptSent: true, feedbackSent: false
    },
    {
      id: 'ORD-1004', orderNumber: '#1004', createdAt: hoursAgoISO(1, 50), type: 'Delivery', tableId: '', tableName: '',
      customerName: 'Siddharth Gupta', customerEmail: 'sid.g@example.com', customerPhone: '+91 99001 44556',
      items: [
        { menuId: 'M-8', name: 'Mutton Rogan Josh', station: 'Main Kitchen', price: 480, qty: 1, notes: 'Medium spice' },
        { menuId: 'M-12', name: 'Jeera Basmati Rice', station: 'Main Kitchen', price: 180, qty: 1, notes: '' },
        { menuId: 'M-13', name: 'Garlic Butter Naan', station: 'Tandoor & Grill', price: 75, qty: 2, notes: '' }
      ],
      subtotal: 810, discount: 0, gst: 40.5, total: 850.5, paymentMode: 'UPI', status: 'Paid', notes: 'Gate #3 drop',
      readyAt: hoursAgoISO(1, 32), paidAt: hoursAgoISO(1, 25), receiptSent: true, feedbackSent: false
    },
    {
      id: 'ORD-1005', orderNumber: '#1005', createdAt: hoursAgoISO(1, 10), type: 'Dine-In', tableId: 'T-6', tableName: 'T-06',
      customerName: 'Kavya Sharma', customerEmail: 'kavya.s@example.com', customerPhone: '+91 99001 55667',
      items: [
        { menuId: 'M-6', name: 'Paneer Butter Masala', station: 'Main Kitchen', price: 320, qty: 1, notes: '' },
        { menuId: 'M-14', name: 'Tandoori Roti', station: 'Tandoor & Grill', price: 40, qty: 3, notes: '' },
        { menuId: 'M-17', name: 'Fresh Lime Mint Cooler', station: 'Bar & Drinks', price: 110, qty: 2, notes: 'No sugar' }
      ],
      subtotal: 660, discount: 0, gst: 33, total: 693, paymentMode: 'UPI', status: 'Paid', notes: '',
      readyAt: hoursAgoISO(0, 52), paidAt: hoursAgoISO(0, 35), receiptSent: true, feedbackSent: false
    },
    {
      id: 'ORD-1006', orderNumber: '#1006', createdAt: hoursAgoISO(0, 18), type: 'Dine-In', tableId: 'T-2', tableName: 'T-02',
      customerName: 'Dev Patel', customerEmail: 'dev.patel@example.com', customerPhone: '+91 99001 66778',
      items: [
        { menuId: 'M-2', name: 'Tandoori Chicken (Half)', station: 'Tandoor & Grill', price: 360, qty: 1, notes: 'Extra mint chutney' },
        { menuId: 'M-10', name: 'Hyderabadi Chicken Biryani', station: 'Main Kitchen', price: 350, qty: 1, notes: '' },
        { menuId: 'M-17', name: 'Fresh Lime Mint Cooler', station: 'Bar & Drinks', price: 110, qty: 2, notes: '' }
      ],
      subtotal: 930, discount: 0, gst: 46.5, total: 976.5, paymentMode: 'UPI', status: 'Ready', notes: '',
      readyAt: hoursAgoISO(0, 2), paidAt: '', receiptSent: false, feedbackSent: false
    },
    {
      id: 'ORD-1007', orderNumber: '#1007', createdAt: hoursAgoISO(0, 9), type: 'Dine-In', tableId: 'T-4', tableName: 'T-04',
      customerName: 'Nisha Kulkarni', customerEmail: '', customerPhone: '+91 99001 77889',
      items: [
        { menuId: 'M-3', name: 'Crispy Corn Pepper', station: 'Main Kitchen', price: 220, qty: 1, notes: '' },
        { menuId: 'M-1', name: 'Paneer Tikka Charcoal', station: 'Tandoor & Grill', price: 290, qty: 1, notes: '' },
        { menuId: 'M-6', name: 'Paneer Butter Masala', station: 'Main Kitchen', price: 320, qty: 1, notes: 'Mild' },
        { menuId: 'M-13', name: 'Garlic Butter Naan', station: 'Tandoor & Grill', price: 75, qty: 4, notes: '' }
      ],
      subtotal: 1130, discount: 0, gst: 56.5, total: 1186.5, paymentMode: 'Card', status: 'Preparing', notes: 'Serve starters first',
      readyAt: '', paidAt: '', receiptSent: false, feedbackSent: false
    },
    {
      id: 'ORD-1008', orderNumber: '#1008', createdAt: hoursAgoISO(0, 3), type: 'Dine-In', tableId: 'T-7', tableName: 'P-01',
      customerName: 'Arjun & Friends', customerEmail: 'arjun.m@example.com', customerPhone: '',
      items: [
        { menuId: 'M-4', name: 'Malai Chicken Seekh', station: 'Tandoor & Grill', price: 340, qty: 2, notes: '' },
        { menuId: 'M-18', name: 'Masala Chai Kulhad', station: 'Bar & Drinks', price: 65, qty: 3, notes: 'Less sweet' }
      ],
      subtotal: 875, discount: 0, gst: 43.75, total: 918.75, paymentMode: 'UPI', status: 'New', notes: 'QR self-order',
      readyAt: '', paidAt: '', receiptSent: false, feedbackSent: false
    }
  ];

  const inventoryLedger = [
    { id: 'LED-1', timestamp: hoursAgoISO(4, 15), itemId: 'INV-1', itemName: 'Chicken (Boneless)', type: 'Order Deduction', delta: -0.25, newStock: 14.5, reason: 'Order #1001 (Butter Chicken)', refOrderId: 'ORD-1001', valueImpact: -65 },
    { id: 'LED-2', timestamp: hoursAgoISO(3), itemId: 'INV-6', itemName: 'Cooking Butter (Unsalted)', type: 'Wastage', delta: -0.4, newStock: 1.4, reason: 'Melted spoilage — walk-in door left ajar', refOrderId: '', valueImpact: -208 },
    { id: 'LED-3', timestamp: hoursAgoISO(2), itemId: 'INV-2', itemName: 'Paneer (Fresh Malai)', type: 'Order Deduction', delta: -0.2, newStock: 3.2, reason: 'Order #1005 (Paneer Butter Masala)', refOrderId: 'ORD-1005', valueImpact: -68 },
    { id: 'LED-4', timestamp: hoursAgoISO(10), itemId: 'INV-3', itemName: 'Basmati Rice (Aged)', type: 'Restock', delta: 15, newStock: 22, reason: 'Morning vendor delivery — Deccan Grains', refOrderId: '', valueImpact: 1650 }
  ];

  const emailLog = [
    { id: 'LOG-1', timestamp: hoursAgoISO(3, 30), type: 'Customer Receipt', recipient: 'ananya.rao@example.com', subject: 'Your Bill #1001 — RasoiFlow Kitchen & Grill', status: 'Sent', details: 'Simulated locally (connect Google Sheets to send via Gmail)' },
    { id: 'LOG-2', timestamp: hoursAgoISO(2, 0), type: 'Low Stock Alert', recipient: 'owner@rasoiflow.example', subject: '⚠️ Low Stock Alert (4 items) — RasoiFlow Kitchen & Grill', status: 'Sent', details: 'Paneer, Butter, Cream, Mango Pulp below minimum' },
    { id: 'LOG-3', timestamp: hoursAgoISO(1, 55), type: 'Supplier PO Draft', recipient: 'supply@nandinidairy.example', subject: 'Purchase Order — RasoiFlow Kitchen & Grill', status: 'Draft Created', details: 'Drafted restock for Paneer, Butter & Cream' }
  ];

  const feedback = [
    { id: 'FB-1', timestamp: hoursAgoISO(2, 50), orderId: '#1001', customerName: 'Ananya Rao', customerEmail: 'ananya.rao@example.com', rating: 5, comment: 'Amazing butter chicken and super fast table service!' },
    { id: 'FB-2', timestamp: hoursAgoISO(1, 20), orderId: '#1003', customerName: 'Meera Iyer', customerEmail: 'meera.iyer@example.com', rating: 4, comment: 'Dal makhani was rich and creamy. Loved the crisp laccha paratha.' }
  ];

  return {
    config: {
      restaurantName: 'RasoiFlow Kitchen & Grill',
      tagline: 'Wood-fired flavours, swift service',
      address: '42 MG Road, Indiranagar, Bengaluru 560038',
      phone: '+91 98765 43210',
      gstin: '29AABCR1234F1Z5',
      currency: '₹',
      gstDefault: 5,
      upiId: 'rasoiflow@upi',
      ownerEmail: 'owner@rasoiflow.example',
      googleReviewUrl: 'https://g.page/r/your-restaurant-review/review',
      telegramBotToken: '',
      telegramChatId: '',
      gasUrl: '',
      autoDailyReportEmail: true,
      autoLowStockEmail: true,
      autoSupplierDrafts: true,
      autoReceiptEmail: true,
      autoFeedbackEmail: true,
      autoLowRatingAlert: true,
      autoTelegramKitchen: false
    },
    tables,
    menu,
    orders,
    inventory,
    inventoryLedger,
    staff,
    emailLog,
    feedback,
    nextOrderSeq: 1009,
    syncQueue: [],
    lastSyncedAt: ''
  };
}
