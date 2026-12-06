(() => {
    'use strict';

    const STORAGE_KEY = 'dukapay_database_v2';
    const OLD_STORAGE_KEY = 'dukapay_database_v1';

    const $ = (id) => document.getElementById(id);

    const today = () => new Date().toISOString().slice(0, 10);

    const number = (value) => Number.parseFloat(value) || 0;

    const money = (value) =>
        `${db.settings.currency || 'KES'} ${Number(value || 0).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;

    const uid = (prefix) =>
        `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const safe = (value) =>
        String(value ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[char]));

    // DEFAULT DATABASE

    const emptyDatabase = () => ({
        customers: [],
        credits: [],
        payments: [],
        products: [],

        settings: {
            shopName: 'My Shop',
            ownerName: '',
            phone: '',
            email: '',
            location: '',
            till: '',
            paybill: '',
            account: '',
            adminName: 'Admin',
            adminEmail: '',
            currency: 'KES',
            language: 'en'
        }
    });

    // LOAD SAVED DATA

    function loadDatabase() {
        try {
            const saved =
                localStorage.getItem(STORAGE_KEY) ||
                localStorage.getItem(OLD_STORAGE_KEY);

            if (!saved) return emptyDatabase();

            const parsed = JSON.parse(saved);
            const base = emptyDatabase();

            return {
                customers: Array.isArray(parsed.customers) ? parsed.customers : [],
                credits: Array.isArray(parsed.credits) ? parsed.credits : [],
                payments: Array.isArray(parsed.payments) ? parsed.payments : [],
                products: Array.isArray(parsed.products) ? parsed.products : [],
                settings: {
                    ...base.settings,
                    ...(parsed.settings || {})
                }
            };

        } catch (error) {
            console.error('Error loading DukaPay data:', error);
            return emptyDatabase();
        }
    }

    let db = loadDatabase();

    // SAVE DATA

    function saveDatabase() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
            return true;

        } catch (error) {
            console.error('Error saving data:', error);
            showMessage('Unable to save data. Check your browser storage.');
            return false;
        }
    }

    // GENERAL FUNCTIONS

    function showMessage(message) {
        let notification = $('duka-notification');

        if (!notification) {
            notification = document.createElement('div');
            notification.id = 'duka-notification';

            Object.assign(notification.style, {
                position: 'fixed',
                top: '25px',
                right: '25px',
                backgroundColor: '#15803d',
                color: '#ffffff',
                padding: '15px 22px',
                borderRadius: '8px',
                boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                zIndex: '99999',
                fontSize: '14px',
                fontFamily: 'Arial, sans-serif',
                fontWeight: '600',
                opacity: '0',
                transform: 'translateY(-10px)',
                transition: 'all 0.3s ease'
            });

            document.body.appendChild(notification);
        }

        notification.textContent = '✓ ' + message;
        notification.style.opacity = '1';
        notification.style.transform = 'translateY(0)';

        clearTimeout(window.dukaNotificationTimer);

        window.dukaNotificationTimer = setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-10px)';
        }, 3000);
    }

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value;
    }

    function setHTML(id, value) {
        const element = $(id);
        if (element) element.innerHTML = value;
    }

    function setValue(id, value) {
        const element = $(id);
        if (element) element.value = value ?? '';
    }

    function setDefaultDate(id) {
        const element = $(id);
        if (element && !element.value) {
            element.value = today();
        }
    }

    function emptyRow(columns, message) {
        return `<tr><td colspan="${columns}">${safe(message)}</td></tr>`;
    }

    function customerById(id) {
        return db.customers.find(item => item.id === id);
    }

    function creditById(id) {
        return db.credits.find(item => item.id === id);
    }

    function customerName(id) {
        return customerById(id)?.name || 'Unknown customer';
    }

    function balanceOfCredit(credit) {
        if (credit.balance !== undefined) {
            return Math.max(0, number(credit.balance));
        }

        const paid = db.payments
            .filter(payment => payment.creditId === credit.id)
            .reduce((sum, payment) => sum + number(payment.amount), 0);

        return Math.max(0, number(credit.amount) - paid);
    }

    function balanceOfCustomer(customerId) {
        return db.credits
            .filter(credit => credit.customerId === customerId)
            .reduce((sum, credit) => sum + balanceOfCredit(credit), 0);
    }

    // NAVIGATION

    const pageDetails = {
        dashboard: ['Dashboard', 'Welcome! Here is your business overview.'],
        customers: ['Customers', 'Register and manage your shop customers.'],
        credit: ['Deni Management', 'Record and monitor customer credit.'],
        payments: ['Payments', 'Record and review customer payments.'],
        stock: ['Stock Management', 'Manage products and stock levels.'],
        reports: ['Reports & Analytics', 'Review your business records.'],
        settings: ['Settings & Security', 'Manage your shop information.']
    };

    function openPage(page) {
        if (!pageDetails[page]) return;

        document.querySelectorAll('.page-section').forEach(section => {
            section.classList.toggle('active', section.id === page);
        });

        document.querySelectorAll('.nav-link[data-page]').forEach(link => {
            link.classList.toggle('active', link.dataset.page === page);
        });

        setText('page-title', pageDetails[page][0]);
        setText('page-subtitle', pageDetails[page][1]);

        $('sidebar')?.classList.remove('open');

        if (page === 'reports') renderReport();
    }

    function showForm(id) {
        const card = $(id);

        if (card) {
            card.hidden = false;
            card.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    }

    function hideForm(id) {
        const card = $(id);
        if (card) card.hidden = true;
    }

    function clearForm(id) {
        const form = $(id);
        if (form) form.reset();
    }

    document.addEventListener('click', event => {

        const pageLink = event.target.closest('[data-page]');

        if (pageLink) {
            event.preventDefault();
            openPage(pageLink.dataset.page);
        }

        const closeButton = event.target.closest('[data-close]');

        if (closeButton) {
            hideForm(closeButton.dataset.close);
        }

        const action = event.target.closest('[data-action]');

        if (!action) return;

        const type = action.dataset.action;
        const id = action.dataset.id;

        if (type === 'delete-customer') deleteCustomer(id);
        if (type === 'delete-credit') deleteCredit(id);
        if (type === 'delete-product') deleteProduct(id);
        if (type === 'receipt') printReceipt(id);
        if (type === 'edit-product') editProduct(id);
    });

    $('menu-toggle')?.addEventListener('click', () => {
        $('sidebar')?.classList.toggle('open');
    });

    $('show-customer-form')?.addEventListener('click', () => {
        showForm('customer-form-card');
    });

    $('show-credit-form')?.addEventListener('click', () => {
        showForm('credit-form-card');
    });

    $('show-payment-form')?.addEventListener('click', () => {
        showForm('payment-form-card');
    });

    $('show-product-form')?.addEventListener('click', () => {
        showForm('product-form-card');
    });

    // CUSTOMER MANAGEMENT

    $('customer-form')?.addEventListener('submit', event => {
        event.preventDefault();

        const name = $('customer-name')?.value.trim();
        const phone = $('customer-phone')?.value.trim();

        if (!name || !phone) {
            return showMessage('Enter customer name and phone number.');
        }

        if (db.customers.some(item => item.phone === phone)) {
            return showMessage('This phone number already exists.');
        }

        db.customers.push({
            id: uid('CUS'),
            name,
            phone,
            location: $('customer-location')?.value.trim() || '',
            email: $('customer-email')?.value.trim() || '',
            createdAt: today()
        });

        if (!saveDatabase()) return;

        clearForm('customer-form');
        hideForm('customer-form-card');
        refresh();

        showMessage('Customer saved successfully.');
    });

    function deleteCustomer(id) {
        const hasRecords =
            db.credits.some(item => item.customerId === id) ||
            db.payments.some(item => item.customerId === id);

        if (hasRecords) {
            return showMessage(
                'This customer has financial records and cannot be deleted.'
            );
        }

        if (!confirm('Delete this customer?')) return;

        db.customers = db.customers.filter(item => item.id !== id);

        saveDatabase();
        refresh();
    }

    function renderCustomers() {
        const query = ($('customer-search')?.value || '').toLowerCase();

        const list = db.customers.filter(item =>
            `${item.name} ${item.phone} ${item.location}`
                .toLowerCase()
                .includes(query)
        );

        setHTML('customers-table', list.length
            ? list.map(item => `
                <tr>
                    <td>${safe(item.id)}</td>
                    <td>${safe(item.name)}</td>
                    <td>${safe(item.phone)}</td>
                    <td>${safe(item.location || '-')}</td>
                    <td>${money(balanceOfCustomer(item.id))}</td>
                    <td>
                        <button type="button"
                            class="danger-btn"
                            data-action="delete-customer"
                            data-id="${safe(item.id)}">
                            Delete
                        </button>
                    </td>
                </tr>
            `).join('')
            : emptyRow(6, 'No customers found.')
        );

        const owing = db.customers.filter(
            item => balanceOfCustomer(item.id) > 0
        );

        setText('customer-count', db.customers.length);
        setText('customers-with-debt', owing.length);

        setText(
            'customer-debt-total',
            money(owing.reduce(
                (sum, item) => sum + balanceOfCustomer(item.id), 0
            ))
        );
    }

    $('customer-search')?.addEventListener('input', renderCustomers);

    // CUSTOMER DROPDOWN OPTIONS

    function refreshCustomerOptions() {
        ['credit-customer', 'payment-customer'].forEach(id => {

            const select = $(id);
            if (!select) return;

            const previous = select.value;

            select.innerHTML =
                '<option value="">Select customer</option>' +
                db.customers.map(item => `
                    <option value="${safe(item.id)}">
                        ${safe(item.name)} - ${safe(item.phone)}
                    </option>
                `).join('');

            if (db.customers.some(item => item.id === previous)) {
                select.value = previous;
            }
        });
    }

    // DENI MANAGEMENT

    $('credit-form')?.addEventListener('submit', event => {
        event.preventDefault();

        const customerId = $('credit-customer')?.value;
        const item = $('credit-item')?.value.trim();
        const amount = number($('credit-amount')?.value);

        if (!customerById(customerId)) {
            return showMessage('Please select a registered customer.');
        }

        if (!item || amount <= 0) {
            return showMessage('Enter items and a valid amount.');
        }

        db.credits.push({
            id: uid('DEN'),
            customerId,
            item,
            amount,
            balance: amount,
            date: $('credit-date')?.value || today(),
            dueDate: $('credit-due-date')?.value || '',
            notes: $('credit-notes')?.value.trim() || ''
        });

        if (!saveDatabase()) return;

        clearForm('credit-form');
        setDefaultDate('credit-date');
        hideForm('credit-form-card');
        refresh();

        showMessage('Deni record saved successfully.');
    });

    function deleteCredit(id) {
        if (db.payments.some(item => item.creditId === id)) {
            return showMessage(
                'This deni has payments attached and cannot be deleted.'
            );
        }

        if (!confirm('Delete this deni record?')) return;

        db.credits = db.credits.filter(item => item.id !== id);

        saveDatabase();
        refresh();
    }

    function renderCredits() {
        const query = ($('credit-search')?.value || '').toLowerCase();

        const list = db.credits.filter(item =>
            `${customerName(item.customerId)} ${item.item}`
                .toLowerCase()
                .includes(query)
        );

        setHTML('credit-table', list.length
            ? list.map(item => {

                const balance = balanceOfCredit(item);

                const status = balance <= 0
                    ? 'Paid'
                    : (item.dueDate && item.dueDate < today()
                        ? 'Overdue'
                        : 'Pending');

                return `
                    <tr>
                        <td>${safe(item.id)}</td>
                        <td>${safe(customerName(item.customerId))}</td>
                        <td>${safe(item.item)}</td>
                        <td>${money(item.amount)}</td>
                        <td>${money(balance)}</td>
                        <td>${safe(item.date)}</td>
                        <td>${safe(item.dueDate || '-')}</td>
                        <td>${status}</td>
                        <td>
                            ${balance > 0
                                ? `<button type="button"
                                    class="danger-btn"
                                    data-action="delete-credit"
                                    data-id="${safe(item.id)}">
                                    Delete
                                   </button>`
                                : '—'}
                        </td>
                    </tr>
                `;
            }).join('')
            : emptyRow(9, 'No credit records found.')
        );

        const total = db.credits.reduce(
            (sum, item) => sum + balanceOfCredit(item), 0
        );

        setText('credit-total', money(total));
        setText('credit-count', db.credits.length);

        setText(
            'credit-customers',
            new Set(
                db.credits
                    .filter(item => balanceOfCredit(item) > 0)
                    .map(item => item.customerId)
            ).size
        );
    }

    $('credit-search')?.addEventListener('input', renderCredits);

        // PAYMENT MANAGEMENT

    function refreshPaymentCreditOptions() {
        const select = $('payment-credit');
        if (!select) return;

        const customerId = $('payment-customer')?.value || '';
        const previous = select.value;

        const available = db.credits.filter(item =>
            item.customerId === customerId &&
            balanceOfCredit(item) > 0
        );

        select.innerHTML =
            '<option value="">General payment / no specific deni</option>' +
            available.map(item => `
                <option value="${safe(item.id)}">
                    ${safe(item.item)} — balance ${money(balanceOfCredit(item))}
                </option>
            `).join('');

        if (available.some(item => item.id === previous)) {
            select.value = previous;
        }
    }

    $('payment-customer')?.addEventListener(
        'change',
        refreshPaymentCreditOptions
    );

    $('payment-form')?.addEventListener('submit', event => {
        event.preventDefault();

        const customerId = $('payment-customer')?.value;
        const amount = number($('payment-amount')?.value);
        const creditId = $('payment-credit')?.value || '';

        if (!customerById(customerId)) {
            return showMessage('Please select a registered customer.');
        }

        if (amount <= 0) {
            return showMessage('Enter a valid payment amount.');
        }

        if (creditId) {
            const credit = creditById(creditId);

            if (!credit || credit.customerId !== customerId) {
                return showMessage('Select a valid deni record.');
            }

            if (amount > balanceOfCredit(credit)) {
                return showMessage(
                    'Payment cannot exceed the remaining deni balance.'
                );
            }

            credit.balance = Math.max(
                0,
                balanceOfCredit(credit) - amount
            );
        }

        db.payments.push({
            id: uid('RCT'),
            customerId,
            creditId,
            amount,
            method: $('payment-method')?.value || 'Cash',
            code: $('payment-code')?.value.trim() || '',
            date: $('payment-date')?.value || today(),
            notes: $('payment-notes')?.value.trim() || ''
        });

        if (!saveDatabase()) return;

        clearForm('payment-form');
        setDefaultDate('payment-date');
        hideForm('payment-form-card');
        refresh();

        showMessage('Payment saved successfully.');
    });

    function renderPayments() {
        const query = ($('payment-search')?.value || '').toLowerCase();

        const list = db.payments.filter(item =>
            `${item.id} ${customerName(item.customerId)} ${item.method} ${item.code}`
                .toLowerCase()
                .includes(query)
        );

        setHTML('payments-table', list.length
            ? [...list].reverse().map(item => `
                <tr>
                    <td>${safe(item.id)}</td>
                    <td>${safe(customerName(item.customerId))}</td>
                    <td>${money(item.amount)}</td>
                    <td>${safe(item.method)}</td>
                    <td>${safe(item.code || '-')}</td>
                    <td>${safe(item.date)}</td>
                    <td>
                        <button type="button"
                            class="secondary-btn"
                            data-action="receipt"
                            data-id="${safe(item.id)}">
                            Receipt
                        </button>
                    </td>
                </tr>
            `).join('')
            : emptyRow(7, 'No payments found.')
        );

        const total = db.payments.reduce(
            (sum, item) => sum + number(item.amount), 0
        );

        const cash = db.payments
            .filter(item => item.method === 'Cash')
            .reduce((sum, item) => sum + number(item.amount), 0);

        const mpesa = db.payments
            .filter(item => item.method === 'M-Pesa')
            .reduce((sum, item) => sum + number(item.amount), 0);

        setText('payment-total', money(total));
        setText('cash-total', money(cash));
        setText('mpesa-total', money(mpesa));
    }

    $('payment-search')?.addEventListener('input', renderPayments);

    // PAYMENT RECEIPT

    function printReceipt(id) {
        const payment = db.payments.find(item => item.id === id);
        if (!payment) return;

        const receipt = `
            <html>
            <head>
                <title>Payment Receipt</title>
                <style>
                    body {
                        font-family: Arial;
                        padding: 30px;
                        max-width: 500px;
                        margin: auto;
                    }
                    h2 { text-align: center; }
                    hr { border: 0; border-top: 1px dashed #888; }
                    p {
                        display: flex;
                        justify-content: space-between;
                    }
                </style>
            </head>
            <body>
                <h2>${safe(db.settings.shopName)}</h2>
                <h3>PAYMENT RECEIPT</h3>
                <hr>
                <p><b>Receipt</b><span>${safe(payment.id)}</span></p>
                <p><b>Customer</b><span>${safe(customerName(payment.customerId))}</span></p>
                <p><b>Date</b><span>${safe(payment.date)}</span></p>
                <p><b>Method</b><span>${safe(payment.method)}</span></p>
                <p><b>Transaction code</b><span>${safe(payment.code || '-')}</span></p>
                <hr>
                <p><b>Amount paid</b><b>${money(payment.amount)}</b></p>
                <hr>
                <p>Thank you for shopping with us.</p>
                <script>
                    window.onload = () => window.print();
                <\/script>
            </body>
            </html>
        `;

        const win = window.open('', '_blank');

        if (!win) {
            return showMessage('Allow pop-ups to print receipts.');
        }

        win.document.open();
        win.document.write(receipt);
        win.document.close();
    }

    // STOCK MANAGEMENT

    $('product-form')?.addEventListener('submit', event => {
        event.preventDefault();

        const name = $('product-name')?.value.trim();
        const cost = number($('product-cost')?.value);
        const price = number($('product-price')?.value);
        const quantity = number($('product-quantity')?.value);

        if (!name || cost < 0 || price < 0 || quantity < 0) {
            return showMessage('Enter valid product details.');
        }

        db.products.push({
            id: uid('PRD'),
            name,
            category: $('product-category')?.value.trim() || '',
            cost,
            price,
            quantity,
            alert: number($('product-alert')?.value) || 5
        });

        if (!saveDatabase()) return;

        clearForm('product-form');
        setValue('product-alert', 5);
        hideForm('product-form-card');
        refresh();

        showMessage('Product saved successfully.');
    });

    function deleteProduct(id) {
        if (!confirm('Delete this product?')) return;

        db.products = db.products.filter(item => item.id !== id);

        saveDatabase();
        refresh();
    }

    function editProduct(id) {
        const product = db.products.find(item => item.id === id);
        if (!product) return;

        const quantity = prompt(
            `Enter new quantity for ${product.name}:`,
            String(product.quantity)
        );

        if (quantity === null) return;

        if (
            quantity.trim() === '' ||
            !Number.isFinite(Number(quantity)) ||
            Number(quantity) < 0
        ) {
            return showMessage('Enter a valid quantity.');
        }

        product.quantity = Number(quantity);

        saveDatabase();
        refresh();
    }

    function renderProducts() {
        const query = ($('product-search')?.value || '').toLowerCase();

        const list = db.products.filter(item =>
            `${item.name} ${item.category}`
                .toLowerCase()
                .includes(query)
        );

        setHTML('products-table', list.length
            ? list.map(item => `
                <tr>
                    <td>${safe(item.id)}</td>
                    <td>${safe(item.name)}</td>
                    <td>${safe(item.category || '-')}</td>
                    <td>${money(item.cost)}</td>
                    <td>${money(item.price)}</td>
                    <td>${item.quantity}</td>
                    <td>
                        ${item.quantity <= item.alert
                            ? '<span class="status-warning">Low stock</span>'
                            : 'In stock'}
                    </td>
                    <td>
                        <button type="button"
                            class="secondary-btn"
                            data-action="edit-product"
                            data-id="${safe(item.id)}">
                            Update Qty
                        </button>

                        <button type="button"
                            class="danger-btn"
                            data-action="delete-product"
                            data-id="${safe(item.id)}">
                            Delete
                        </button>
                    </td>
                </tr>
            `).join('')
            : emptyRow(8, 'No products found.')
        );

        setText('product-count', db.products.length);

        setText(
            'stock-value',
            money(db.products.reduce(
                (sum, item) => sum + number(item.cost) * number(item.quantity),
                0
            ))
        );

        setText(
            'low-stock-count',
            db.products.filter(item => item.quantity <= item.alert).length
        );
    }

    $('product-search')?.addEventListener('input', renderProducts);

    // DASHBOARD

    function renderDashboard() {
        const totalCredit = db.credits.reduce(
            (sum, item) => sum + number(item.amount), 0
        );

        const totalPayments = db.payments.reduce(
            (sum, item) => sum + number(item.amount), 0
        );

        const debt = db.credits.reduce(
            (sum, item) => sum + balanceOfCredit(item), 0
        );

        setText(
            'current-date',
            new Date().toLocaleDateString('en-KE', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            })
        );

        setText('total-sales', money(totalCredit));
        setText('total-debt', money(debt));
        setText('total-customers', db.customers.length);
        setText('total-payments', money(totalPayments));

        const transactions = [
            ...db.credits.map(item => ({
                name: customerName(item.customerId),
                type: 'Deni recorded',
                amount: item.amount,
                date: item.date
            })),

            ...db.payments.map(item => ({
                name: customerName(item.customerId),
                type: 'Payment received',
                amount: item.amount,
                date: item.date
            }))
        ]
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .slice(0, 8);

        setHTML('recent-transactions', transactions.length
            ? transactions.map(item => `
                <tr>
                    <td>${safe(item.name)}</td>
                    <td>${safe(item.type)}</td>
                    <td>${money(item.amount)}</td>
                    <td>${safe(item.date)}</td>
                </tr>
            `).join('')
            : emptyRow(4, 'No transactions recorded yet.')
        );
    }

    // REPORT SUMMARY

    function renderReportsSummary() {
        const creditTotal = db.credits.reduce(
            (sum, item) => sum + number(item.amount), 0
        );

        const paymentsTotal = db.payments.reduce(
            (sum, item) => sum + number(item.amount), 0
        );

        const debt = db.credits.reduce(
            (sum, item) => sum + balanceOfCredit(item), 0
        );

        const estimatedProfit = db.products.reduce(
            (sum, item) =>
                sum + (number(item.price) - number(item.cost)) * number(item.quantity),
            0
        );

        setText('report-sales', money(creditTotal));
        setText('report-payments', money(paymentsTotal));
        setText('report-debt', money(debt));
        setText('report-profit', money(estimatedProfit));
    }

        // REPORT GENERATION

    function renderReport() {
        const type = $('report-type')?.value || 'all';
        const start = $('report-start')?.value || '';
        const end = $('report-end')?.value || '';

        const inRange = date =>
            (!start || date >= start) &&
            (!end || date <= end);

        let rows = [];

        if (['all', 'sales', 'credit'].includes(type)) {
            rows.push(
                ...db.credits
                    .filter(item => inRange(item.date))
                    .map(item => ({
                        date: item.date,
                        type: 'Deni / Credit',
                        name: customerName(item.customerId),
                        detail: item.item,
                        amount: item.amount
                    }))
            );
        }

        if (type === 'all' || type === 'payments') {
            rows.push(
                ...db.payments
                    .filter(item => inRange(item.date))
                    .map(item => ({
                        date: item.date,
                        type: 'Payment',
                        name: customerName(item.customerId),
                        detail: item.method,
                        amount: item.amount
                    }))
            );
        }

        if (type === 'all' || type === 'stock') {
            rows.push(
                ...db.products.map(item => ({
                    date: '-',
                    type: 'Stock',
                    name: item.name,
                    detail: `${item.quantity} units`,
                    amount: item.cost * item.quantity
                }))
            );
        }

        rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

        setHTML('report-results', rows.length
            ? `
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Type</th>
                                <th>Customer / Product</th>
                                <th>Details</th>
                                <th>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows.map(item => `
                                <tr>
                                    <td>${safe(item.date)}</td>
                                    <td>${safe(item.type)}</td>
                                    <td>${safe(item.name)}</td>
                                    <td>${safe(item.detail)}</td>
                                    <td>${money(item.amount)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `
            : '<p>No records match the selected report.</p>'
        );

        const canvas = $('performance-chart');

        if (canvas) {
            const paymentTotal = db.payments
                .filter(item => inRange(item.date))
                .reduce((sum, item) => sum + item.amount, 0);

            const creditTotal = db.credits
                .filter(item => inRange(item.date))
                .reduce((sum, item) => sum + item.amount, 0);

            canvas.innerHTML = `
                <div class="report-bars">
                    <p>Credit recorded: <strong>${money(creditTotal)}</strong></p>
                    <p>Payments received: <strong>${money(paymentTotal)}</strong></p>
                </div>
            `;
        }
    }

    $('generate-report')?.addEventListener('click', renderReport);
    $('report-type')?.addEventListener('change', renderReport);
    $('report-start')?.addEventListener('change', renderReport);
    $('report-end')?.addEventListener('change', renderReport);

    // EXPORT REPORT TO CSV

    function downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');

        link.href = url;
        link.download = filename;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    $('export-csv')?.addEventListener('click', () => {
        const rows = [
            ['Date', 'Type', 'Customer', 'Details', 'Amount']
        ];

        db.credits.forEach(item => {
            rows.push([
                item.date,
                'Deni / Credit',
                customerName(item.customerId),
                item.item,
                item.amount
            ]);
        });

        db.payments.forEach(item => {
            rows.push([
                item.date,
                'Payment',
                customerName(item.customerId),
                item.method,
                item.amount
            ]);
        });

        const csv = rows.map(row =>
            row.map(cell =>
                `"${String(cell ?? '').replace(/"/g, '""')}"`
            ).join(',')
        ).join('\r\n');

        downloadFile(
            csv,
            'dukapay-report.csv',
            'text/csv;charset=utf-8'
        );
    });

    $('print-report')?.addEventListener('click', () => {
        window.print();
    });

    // SETTINGS

    function loadSettings() {
        const settings = db.settings;

        setValue('shop-name', settings.shopName);
        setValue('shop-owner', settings.ownerName);
        setValue('shop-phone', settings.phone);
        setValue('shop-email', settings.email);
        setValue('shop-location', settings.location);
        setValue('shop-till', settings.till);
        setValue('shop-paybill', settings.paybill);
        setValue('shop-account', settings.account);
        setValue('admin-name', settings.adminName);
        setValue('admin-email', settings.adminEmail);
        setValue('currency-setting', settings.currency || 'KES');
        setValue('business-language', settings.language || 'en');

        setText(
            'sidebar-shop-name',
            settings.shopName || 'My Shop'
        );
    }

    $('shop-settings-form')?.addEventListener('submit', event => {
        event.preventDefault();

        db.settings = {
            ...db.settings,

            shopName: $('shop-name')?.value.trim() || 'My Shop',
            ownerName: $('shop-owner')?.value.trim() || '',
            phone: $('shop-phone')?.value.trim() || '',
            email: $('shop-email')?.value.trim() || '',
            location: $('shop-location')?.value.trim() || '',
            till: $('shop-till')?.value.trim() || '',
            paybill: $('shop-paybill')?.value.trim() || '',
            account: $('shop-account')?.value.trim() || ''
        };

        if (!saveDatabase()) return;

        refresh();

        showMessage('Shop settings saved successfully.');
    });

    $('save-admin')?.addEventListener('click', () => {
        db.settings.adminName =
            $('admin-name')?.value.trim() || 'Admin';

        db.settings.adminEmail =
            $('admin-email')?.value.trim() || '';

        db.settings.currency =
            $('currency-setting')?.value || 'KES';

        db.settings.language =
            $('business-language')?.value || 'en';

        if (!saveDatabase()) return;

        refresh();

        showMessage('Administrator settings saved.');
    });

    // BACKUP DATA

    $('backup-data')?.addEventListener('click', () => {
        downloadFile(
            JSON.stringify(db, null, 2),
            'dukapay-backup.json',
            'application/json'
        );

        showMessage('Backup downloaded successfully.');
    });

    // RESTORE DATA

    $('restore-data-btn')?.addEventListener('click', () => {
        $('restore-file')?.click();
    });

    $('restore-file')?.addEventListener('change', async event => {
        const file = event.target.files?.[0];

        if (!file) return;

        try {
            const imported = JSON.parse(await file.text());

            if (
                !imported ||
                !Array.isArray(imported.customers) ||
                !Array.isArray(imported.credits) ||
                !Array.isArray(imported.payments) ||
                !Array.isArray(imported.products)
            ) {
                throw new Error('Invalid backup');
            }

            if (!confirm('Restore this backup? Current data will be replaced.')) {
                return;
            }

            const base = emptyDatabase();

            db = {
                customers: imported.customers,
                credits: imported.credits,
                payments: imported.payments,
                products: imported.products,
                settings: {
                    ...base.settings,
                    ...(imported.settings || {})
                }
            };

            if (!saveDatabase()) return;

            refresh();

            showMessage('Backup restored successfully.');

        } catch (error) {
            console.error('Restore error:', error);

            showMessage(
                'Could not restore this file. Please select a valid DukaPay backup.'
            );
        }

        event.target.value = '';
    });

    // RESET DATA

    $('reset-data')?.addEventListener('click', () => {
        if (!confirm(
            'Are you sure? This will permanently clear all DukaPay records. Download a backup first.'
        )) {
            return;
        }

        db = emptyDatabase();

        if (!saveDatabase()) return;

        refresh();

        showMessage('DukaPay data has been reset.');
    });

    // REFRESH ALL MODULES

    function refresh() {
        renderDashboard();
        renderCustomers();
        renderCredits();
        renderPayments();
        renderProducts();
        renderReportsSummary();

        refreshCustomerOptions();
        refreshPaymentCreditOptions();

        loadSettings();
    }

    // START APPLICATION

    setDefaultDate('credit-date');
    setDefaultDate('payment-date');

    refresh();
    renderReport();
    openPage('dashboard');

})();