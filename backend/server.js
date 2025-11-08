const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database("./ecommerce.db", (err) => {
  if (err) {
    console.error("Database connection failed:", err);
  } else {
    console.log("Database connected successfully");
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    image TEXT,
    description TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    productId INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (productId) REFERENCES products(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customerName TEXT NOT NULL,
    customerEmail TEXT NOT NULL,
    total REAL NOT NULL,
    timestamp TEXT NOT NULL,
    items TEXT NOT NULL
  )`);

  db.get("SELECT COUNT(*) as count FROM products", (err, row) => {
    if (row && row.count === 0) {
      const products = [
        {
          name: "Wireless Headphones",
          price: 79.99,
          image:
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300",
          description: "High-quality audio experience",
        },
        {
          name: "Smart Watch Pro",
          price: 199.99,
          image:
            "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300",
          description: "Track fitness and stay connected",
        },
        {
          name: "Laptop Backpack",
          price: 49.99,
          image:
            "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=300",
          description: "Spacious and comfortable design",
        },
        {
          name: "USB-C Fast Charger",
          price: 12.99,
          image:
            "https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?w=300",
          description: "Quick charge for all devices",
        },
        {
          name: "Bluetooth Speaker",
          price: 59.99,
          image:
            "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=300",
          description: "Immersive 360° sound quality",
        },
        {
          name: "Premium Phone Case",
          price: 24.99,
          image:
            "https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?w=300",
          description: "Military grade protection",
        },
        {
          name: "Ergonomic Mouse",
          price: 34.99,
          image:
            "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=300",
          description: "Comfortable for long hours",
        },
        {
          name: "LED Desk Lamp",
          price: 44.99,
          image:
            "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=300",
          description: "Adjustable brightness levels",
        },
      ];

      const stmt = db.prepare(
        "INSERT INTO products (name, price, image, description) VALUES (?, ?, ?, ?)"
      );
      products.forEach((p) =>
        stmt.run(p.name, p.price, p.image, p.description)
      );
      stmt.finalize();
      console.log("Products initialized successfully");
    }
  });
}

app.get("/api/products", (req, res) => {
  db.all("SELECT * FROM products", (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Failed to fetch products" });
    }
    res.json(rows);
  });
});

app.post("/api/cart", (req, res) => {
  const { productId, quantity } = req.body;

  if (!productId || !quantity || quantity < 1) {
    return res
      .status(400)
      .json({ error: "Valid product ID and quantity required" });
  }

  db.get("SELECT * FROM products WHERE id = ?", [productId], (err, product) => {
    if (err) {
      return res.status(500).json({ error: "Database error occurred" });
    }
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    db.get(
      "SELECT * FROM cart WHERE productId = ?",
      [productId],
      (err, item) => {
        if (err) {
          return res.status(500).json({ error: "Database error occurred" });
        }

        if (item) {
          db.run(
            "UPDATE cart SET quantity = quantity + ? WHERE productId = ?",
            [quantity, productId],
            function (err) {
              if (err) {
                return res.status(500).json({ error: "Failed to update cart" });
              }
              res.json({
                message: "Cart updated successfully",
                cartItemId: item.id,
              });
            }
          );
        } else {
          db.run(
            "INSERT INTO cart (productId, quantity) VALUES (?, ?)",
            [productId, quantity],
            function (err) {
              if (err) {
                return res
                  .status(500)
                  .json({ error: "Failed to add item to cart" });
              }
              res.json({
                message: "Product added to cart",
                cartItemId: this.lastID,
              });
            }
          );
        }
      }
    );
  });
});

app.get("/api/cart", (req, res) => {
  const query = `
    SELECT cart.id, cart.quantity, products.id as productId, 
           products.name, products.price, products.image 
    FROM cart 
    JOIN products ON cart.productId = products.id
  `;

  db.all(query, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Failed to fetch cart" });
    }

    const total = rows.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    res.json({
      items: rows,
      total: Math.round(total * 100) / 100,
    });
  });
});

app.delete("/api/cart/:id", (req, res) => {
  const { id } = req.params;

  db.run("DELETE FROM cart WHERE id = ?", [id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Failed to remove item" });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: "Item not found in cart" });
    }
    res.json({ message: "Item removed successfully" });
  });
});

app.put("/api/cart/:id", (req, res) => {
  const { id } = req.params;
  const { quantity } = req.body;

  if (!quantity || quantity < 1) {
    return res.status(400).json({ error: "Quantity must be at least 1" });
  }

  db.run(
    "UPDATE cart SET quantity = ? WHERE id = ?",
    [quantity, id],
    function (err) {
      if (err) {
        return res.status(500).json({ error: "Failed to update quantity" });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: "Item not found in cart" });
      }
      res.json({ message: "Quantity updated successfully" });
    }
  );
});

app.post("/api/checkout", (req, res) => {
  const { customerName, customerEmail, cartItems } = req.body;

  if (!customerName || !customerEmail || !cartItems || cartItems.length === 0) {
    return res
      .status(400)
      .json({ error: "Please provide all required information" });
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(customerEmail)) {
    return res
      .status(400)
      .json({ error: "Please provide a valid email address" });
  }

  const total = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const roundedTotal = Math.round(total * 100) / 100;
  const timestamp = new Date().toISOString();

  db.run(
    "INSERT INTO orders (customerName, customerEmail, total, timestamp, items) VALUES (?, ?, ?, ?, ?)",
    [
      customerName,
      customerEmail,
      roundedTotal,
      timestamp,
      JSON.stringify(cartItems),
    ],
    function (err) {
      if (err) {
        return res.status(500).json({ error: "Order processing failed" });
      }

      const orderId = this.lastID;

      db.run("DELETE FROM cart", (err) => {
        if (err) {
          console.error("Cart clearing failed:", err);
        }

        res.json({
          success: true,
          receipt: {
            orderId,
            customerName,
            customerEmail,
            items: cartItems,
            total: roundedTotal,
            timestamp,
            message: "Thank you for your order!",
          },
        });
      });
    }
  );
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log("Ready to handle requests");
});
