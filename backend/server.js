const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2');

const app = express();
const PORT = 5000;
const SECRET_KEY = "your_secret_key";


app.use(cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'customer_info'
});




app.post('/login', (req, res) => {
    const { name, password } = req.body;

    const sql = "SELECT * FROM users WHERE UserName = ? AND password = ?";

    db.query(sql, [name, password], (err, data) => {
        if (err) {

            return res.json({ message: 'Server error' });
        }

        if (data.length > 0) {
            const token = jwt.sign({ name }, SECRET_KEY, { expiresIn: '1h' });
            res.cookie('token', token, { httpOnly: true });
            return res.json({ status: "success", user: data[0] });
        } else {
            return res.status(401).json({ message: "Invalid credentials" });
        }
    });
});

app.post('/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ status: "success" });
});



// CREATE CUSTOMER
app.post('/customers', (req, res) => {
    console.log('POST /customers - Body:', req.body);

    const { cust_fname, cust_lname, location, telephone } = req.body;


    const sql = `INSERT INTO customer (cust_fname, cust_lname, location, telephone) VALUES (?, ?, ?, ?)`;

    db.query(sql, [cust_fname, cust_lname, location, telephone], (err, result) => {
        if (err) {

            return res.status(500).json({ message: "Error adding customer", error: err.message });
        }
    });
});

// READ ALL CUSTOMERS
app.get('/customers', (req, res) => {
    console.log('GET /customers - Fetching all customers');

    db.query("SELECT * FROM customer ORDER BY cust_id DESC", (err, data) => {
        if (err) {

            return res.status(500).json({ message: "Error fetching customers" });
        }
        res.json(data);
    });
});

// READ SINGLE CUSTOMER
app.get('/customers/:id', (req, res) => {
    const Id = req.params.id;

    db.query("SELECT * FROM customer WHERE cust_id = ?", [Id], (err, data) => {
        if (err) {
            return res.status(500).json({ message: "Error fetching customer" });
        }

        if (data.length === 0) {
            return res.status(404).json({ message: "Customer not found" });
        }

        res.json(data[0]);
    });
});

// UPDATE CUSTOMER
app.put('/customers/:id', (req, res) => {
    const { cust_fname, cust_lname, location, telephone } = req.body;
    const customerId = req.params.id;

    const sql = `UPDATE customer SET cust_fname=?, cust_lname=?, location=?, telephone=? WHERE cust_id=?`;

    db.query(sql, [cust_fname, cust_lname, location, telephone, customerId], (err, result) => {
        if (err) {

            return res.status(500).json({ message: "Error updating customer" });
        }

        res.json({ message: "Customer updated successfully" });
    });
});

// DELETE CUSTOMER
app.delete('/customers/:id', (req, res) => {
    const customerId = req.params.id;

    // Check if customer has orders
    db.query("SELECT COUNT(*) as orderCount FROM orders WHERE cust_id = ?", [customerId], (err, result) => {
        if (err) {
            console.error('Check orders error:', err);
            return res.status(500).json({ message: "Error checking customer orders", error: err.message });
        }

        if (result[0].orderCount > 0) {
            return res.status(400).json({
                message: "Cannot delete customer with existing orders",
                orderCount: result[0].orderCount
            });
        }

        db.query("DELETE FROM customer WHERE cust_id = ?", [customerId], (err, deleteResult) => {
            if (err) {
                console.error('Delete customer error:', err);
                return res.status(500).json({ message: "Error deleting customer", error: err.message });
            }

            if (deleteResult.affectedRows === 0) {
                return res.status(404).json({ message: "Customer not found" });
            }

            res.json({ message: "Customer deleted successfully" });
        });
    });
});

// ============= PRODUCT CRUD =============

// CREATE PRODUCT
app.post('/products', (req, res) => {

    const { productname, product_quantity, unit_price } = req.body;



    const qty = Number(product_quantity);
    const price = Number(unit_price);


    const total_price = qty * price;

    const sql = `INSERT INTO products (ProductName, product_quantity, unit_price, total_price) VALUES (?, ?, ?, ?)`;

    db.query(sql, [productname, qty, price, total_price], (err, result) => {
        if (err) {
            return res.status(500).json({ message: "Insert error" });
        }


    });
});

// READ ALL PRODUCTS
app.get('/products', (req, res) => {
    db.query("SELECT * FROM products ORDER BY ProductCode DESC", (err, data) => {
        if (err) {

            return res.status(500).json({ message: "Fetch error" });
        }
        res.json(data);
    });
});

// UPDATE PRODUCT
app.put('/products/:id', (req, res) => {
    const { productname, product_quantity, unit_price } = req.body;



    const qty = Number(product_quantity);
    const price = Number(unit_price);
    const total_price = qty * price;

    const sql = `UPDATE products SET ProductName=?, product_quantity=?, unit_price=?, total_price=? WHERE ProductCode=?`;

    db.query(sql, [productname, qty, price, total_price, req.params.id], (err, result) => {
        if (err) {
            console.error('Update error:', err);
            return res.status(500).json({ message: "Update error" });
        }



        res.json({ message: "Updated successfully" });
    });
});

// DELETE PRODUCT
app.delete('/products/:id', (req, res) => {
    db.query("DELETE FROM products WHERE ProductCode = ?", [req.params.id], (err, result) => {
        if (err) {
            console.error('Delete error:', err);
            return res.status(500).json({ message: "Delete error", error: err.message });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json({ message: "Deleted successfully" });
    });
});

// ============= ORDER CRUD =============

// CREATE ORDER
app.post('/orders', (req, res) => {
    console.log('POST /orders - Body:', req.body);

    const { cust_id, ProductCode, order_data, quantity, unit_price } = req.body;




    // Check if product exists and has enough stock
    const checkStock = "SELECT product_quantity FROM products WHERE ProductCode = ?";
    db.query(checkStock, [ProductCode], (err, product) => {
        if (err) {
            return res.status(500).json({ message: "Error checking product", error: err.message });
        }

        if (product.length === 0) {
            return res.status(404).json({ message: "Product not found" });
        }

        if (product[0].product_quantity < quantity) {
            return res.status(400).json({ message: "Insufficient stock" });
        }

        // Start transaction
        db.beginTransaction((err) => {
            if (err) {
                return res.status(500).json({ message: "Transaction error", error: err.message });
            }

            // Insert order
            const total_price = quantity * unit_price;
            const insertOrder = `INSERT INTO orders (cust_id, ProductCode, order_data, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?, ?)`;

            db.query(insertOrder, [cust_id, ProductCode, order_data, quantity, unit_price, total_price], (err, result) => {
                if (err) {
                    console.error('Insert order error:', err);
                    return db.rollback(() => {
                        res.status(500).json({ message: "Error creating order", error: err.message });
                    });
                }

                // Update product stock
                const updateStock = "UPDATE products SET product_quantity = product_quantity - ? WHERE ProductCode = ?";
                db.query(updateStock, [quantity, ProductCode], (err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ message: "Error updating stock", error: err.message });
                        });
                    }

                    db.commit((err) => {
                        if (err) {
                            return db.rollback(() => {
                                res.status(500).json({ message: "Error committing transaction", error: err.message });
                            });
                        }

                        res.json({
                            message: "Order created successfully",
                            order_number: result.insertId
                        });
                    });
                });
            });
        });
    });
});

// READ ALL ORDERS with customer and product details
app.get('/orders', (req, res) => {
    const sql = `
        SELECT 
            o.order_number,
            o.cust_id,
            o.ProductCode,
            o.order_data,
            o.quantity,
            o.unit_price,
            o.total_price,
            c.cust_fname,
            c.cust_lname,
            c.location,
            c.telephone,
            p.ProductName
        FROM orders o
        JOIN customer c ON o.cust_id = c.cust_id
        JOIN products p ON o.ProductCode = p.ProductCode
        ORDER BY o.order_data DESC, o.order_number DESC
    `;

    db.query(sql, (err, data) => {
        if (err) {
            console.error('Fetch orders error:', err);
            return res.status(500).json({ message: "Error fetching orders", error: err.message });
        }
        res.json(data);
    });
});

// DELETE ORDER
app.delete('/orders/:id', (req, res) => {
    // Get order details first to restore stock
    const getOrder = "SELECT ProductCode, quantity FROM orders WHERE order_number = ?";
    db.query(getOrder, [req.params.id], (err, order) => {
        if (err) {
            return res.status(500).json({ message: "Error fetching order", error: err.message });
        }

        if (order.length === 0) {
            return res.status(404).json({ message: "Order not found" });
        }

        const { ProductCode, quantity } = order[0];

        // Start transaction
        db.beginTransaction((err) => {
            if (err) {
                return res.status(500).json({ message: "Transaction error", error: err.message });
            }

            // Delete order
            const deleteOrder = "DELETE FROM orders WHERE order_number = ?";
            db.query(deleteOrder, [req.params.id], (err) => {
                if (err) {
                    return db.rollback(() => {
                        res.status(500).json({ message: "Error deleting order", error: err.message });
                    });
                }

                // Restore product stock
                const restoreStock = "UPDATE products SET product_quantity = product_quantity + ? WHERE ProductCode = ?";
                db.query(restoreStock, [quantity, ProductCode], (err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ message: "Error restoring stock", error: err.message });
                        });
                    }

                    db.commit((err) => {
                        if (err) {
                            return db.rollback(() => {
                                res.status(500).json({ message: "Error committing transaction", error: err.message });
                            });
                        }

                        res.json({ message: "Order deleted successfully" });
                    });
                });
            });
        });
    });
});

// ============= DAILY REPORT =============
app.get('/daily-report', (req, res) => {
    const { date } = req.query;
    const reportDate = date || new Date().toISOString().split('T')[0];

    console.log(` Generating report for date: ${reportDate}`);

    const sql = `
        SELECT 
            o.order_number,
            o.order_data,
            o.quantity,
            o.unit_price,
            o.total_price,
            CONCAT(c.cust_fname, ' ', c.cust_lname) as customer_name,
            c.location,
            c.telephone,
            p.ProductName,
            p.ProductCode
        FROM orders o
        JOIN customer c ON o.cust_id = c.cust_id
        JOIN products p ON o.ProductCode = p.ProductCode
        WHERE DATE(o.order_data) = ?
        ORDER BY o.order_number DESC
    `;

    db.query(sql, [reportDate], (err, orders) => {
        if (err) {
            console.error('Report error:', err);
            return res.status(500).json({
                message: 'Error generating report',
                error: err.message,
                sql: sql
            });
        }

        // Calculate summary
        const summary = {
            total_orders: orders.length,
            total_items: orders.reduce((sum, order) => sum + (order.quantity || 0), 0),
            total_revenue: orders.reduce((sum, order) => sum + parseFloat(order.total_price || 0), 0)
        };

        console.log(`Found ${orders.length} orders for ${reportDate}`);

        res.json({
            date: reportDate,
            orders,
            summary,
            generated_at: new Date().toISOString()
        });
    });
});






app.listen(PORT, () => {
    console.log(` Server running on http://localhost:${PORT}`);

});