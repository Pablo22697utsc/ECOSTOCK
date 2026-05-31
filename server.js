const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");
const path = require("path");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// 🔐 CLAVE SECRETA (ya corregido)
const SECRET = "miclave123";

console.log("SECRET:", SECRET);

// 🌐 Página principal
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// 📧 Configuración de correo
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "floresemiliano906@gmail.com", // 🔥 CAMBIA ESTO
    pass: "Msju hnir cnpd pfbv"   // 🔥 CAMBIA ESTO (NO tu contraseña normal)
  }
});

/* ===== REGISTRO ===== */
app.post("/register", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password || password.length < 6) {
    return res.status(400).json({ msg: "Datos inválidos" });
  }

  const hash = await bcrypt.hash(password, 10);

  db.run(
    "INSERT INTO users(email,password) VALUES(?,?)",
    [email, hash],
    function (err) {
      if (err) return res.status(500).json({ msg: "Usuario existente" });
      res.status(201).json({ msg: "Usuario creado" });
    }
  );
});

/* ===== RECUPERAR CONTRASEÑA ===== */
app.post("/forgot-password", (req, res) => {
  const { email } = req.body;

  db.get("SELECT * FROM users WHERE email=?", [email], (err, user) => {
    if (!user) {
      return res.status(404).json({ msg: "Usuario no encontrado" });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expires = Date.now() + (1000 * 60 * 10);

    db.run(
      "INSERT INTO password_resets(email,token,expires) VALUES(?,?,?)",
      [email, token, expires]
    );

    const link = `http://localhost:3000/reset.html?token=${token}`;

    const mailOptions = {
      from: "EcoStock <tu_correo@gmail.com>",
      to: email,
      subject: "Recuperación de contraseña - EcoStock",
      html: `
        <h2>Recuperar contraseña</h2>
        <p>Haz clic en el siguiente enlace:</p>
        <a href="${link}">${link}</a>
        <p>Expira en 10 minutos</p>
      `
    };

    transporter.sendMail(mailOptions, (error, info) => {
      if (error) {
        console.log(error);
        return res.status(500).json({ msg: "Error enviando correo" });
      } else {
        res.json({ msg: "Correo enviado" });
      }
    });
  });
});

/* ===== RESET PASSWORD ===== */
app.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;

  db.get(
    "SELECT * FROM password_resets WHERE token=?",
    [token],
    async (err, reset) => {
      if (!reset) return res.status(400).json({ msg: "Token inválido" });

      if (Date.now() > reset.expires) {
        return res.status(400).json({ msg: "Token expirado" });
      }

      const hash = await bcrypt.hash(password, 10);

      db.run(
        "UPDATE users SET password=? WHERE email=?",
        [hash, reset.email]
      );

      res.json({ msg: "Contraseña actualizada" });
    }
  );
});

/* ===== LOGIN ===== */
app.post("/login", (req, res) => {
  const { email, password } = req.body;

  db.get("SELECT * FROM users WHERE email=?", [email], async (err, user) => {
    if (!user) return res.status(404).json({ msg: "Usuario no encontrado" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ msg: "Contraseña incorrecta" });

    const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: "1h" });
    res.json({ token });
  });
});

/* ===== MIDDLEWARE ===== */
function verifyToken(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(403).json({ msg: "Acceso denegado" });

  jwt.verify(token, SECRET, (err, data) => {
    if (err) return res.status(401).json({ msg: "Token inválido" });
    req.user = data;
    next();
  });
}

/* ===== RUTA PROTEGIDA ===== */
app.get("/protected", verifyToken, (req, res) => {
  res.json({ msg: "Ruta protegida OK" });
});

/* ===== CONFIGURACIÓN ===== */
app.post("/change-password", verifyToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user_id = req.user.id;

  db.get("SELECT * FROM users WHERE id=?", [user_id], async (err, user) => {
    if (!user) return res.status(404).json({ msg: "Usuario no encontrado" });

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(401).json({ msg: "Contraseña actual incorrecta" });

    const hash = await bcrypt.hash(newPassword, 10);
    db.run("UPDATE users SET password=? WHERE id=?", [hash, user_id], (err) => {
      if (err) return res.status(500).json({ msg: "Error al actualizar" });
      res.json({ msg: "Contraseña actualizada correctamente" });
    });
  });
});

/* ===== PRODUCTOS ===== */
app.post("/products", verifyToken, (req, res) => {
  const { name, date, status } = req.body;
  const user_id = req.user.id;

  db.run(
    "INSERT INTO products(name,date,status,user_id) VALUES(?,?,?,?)",
    [name, date, status, user_id],
    function (err) {
      if (err) return res.status(500).json({ msg: "Error guardando" });
      res.json({ msg: "Producto guardado" });
    }
  );
});

app.get("/products", verifyToken, (req, res) => {
  db.all(
    "SELECT * FROM products WHERE user_id=?",
    [req.user.id],
    (err, rows) => {
      if (err) return res.status(500).json({ msg: "Error" });
      res.json(rows);
    }
  );
});

app.delete("/products/:id", verifyToken, (req, res) => {
  db.run(
    "DELETE FROM products WHERE id=?",
    [req.params.id],
    function (err) {
      if (err) return res.status(500).json({ msg: "Error" });
      res.json({ msg: "Eliminado" });
    }
  );
});

/* ===== SERVIDOR ===== */
app.listen(3000, () => {
  console.log("Servidor corriendo en http://localhost:3000");
});
