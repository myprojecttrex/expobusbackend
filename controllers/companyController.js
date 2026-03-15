// controllers/companyController.js
// ═══════════════════════════════════════════════════════════
// Company Admin APIs — Drivers, Buses, Routes, Dashboard
// ═══════════════════════════════════════════════════════════

const db = require("../config/db");

// ── GET /api/company/dashboard ────────────────────────────
async function getDashboard(req, res) {
  try {
    const company_id = req.user.company_id;

    const [[{ drivers }]]  = await db.query("SELECT COUNT(*) AS drivers FROM drivers WHERE company_id = ?", [company_id]);
    const [[{ buses }]]    = await db.query("SELECT COUNT(*) AS buses FROM buses WHERE company_id = ?", [company_id]);
    const [[{ routes }]]   = await db.query("SELECT COUNT(*) AS routes FROM routes WHERE company_id = ?", [company_id]);
    const [[{ pending }]]  = await db.query("SELECT COUNT(*) AS pending FROM trip_codes WHERE company_id = ? AND status = 'pending'", [company_id]);
    const [[{ active }]]   = await db.query("SELECT COUNT(*) AS active FROM trip_codes WHERE company_id = ? AND status = 'active'", [company_id]);

    return res.json({
      success: true,
      stats: { drivers, buses, routes, pendingTrips: pending, activeTrips: active },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── GET /api/company/drivers ──────────────────────────────
async function getDrivers(req, res) {
  try {
    const company_id = req.user.company_id;
    const [rows] = await db.query(
      `SELECT d.driver_id, d.name, d.phone, d.licence_number AS license,
              d.experience, d.status,
              b.bus_number, b.bus_id
       FROM drivers d
       LEFT JOIN driver_bus_assign dba ON d.driver_id = dba.driver_id
       LEFT JOIN buses b               ON dba.bus_id   = b.bus_id
       WHERE d.company_id = ?
       ORDER BY d.driver_id ASC`,
      [company_id]
    );
    return res.json({ success: true, drivers: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── POST /api/company/drivers ─────────────────────────────
async function addDriver(req, res) {
  try {
    const company_id = req.user.company_id;
    const { name, phone, license } = req.body;
    
    // We strictly require name and phone. Support for license is optional.
    if (!name || !phone)
      return res.status(400).json({ success: false, error: "Name and Phone are required." });

    // Validate phone for exactly 10 digits
    if (!/^\d{10}$/.test(phone)) {
      return res.status(400).json({ success: false, error: "Phone number must be exactly 10 digits." });
    }

    // Check duplicate phone
    const [existing] = await db.query("SELECT driver_id FROM drivers WHERE phone = ? LIMIT 1", [phone]);
    if (existing.length)
      return res.status(409).json({ success: false, error: "Driver with this phone number already exists." });

    // Automatically generate 8-character random password
    const password = Math.random().toString(36).slice(-8);

    const [result] = await db.query(
      "INSERT INTO drivers (company_id, name, phone, password, licence_number, status) VALUES (?, ?, ?, ?, ?, 'active')",
      [company_id, name, phone, password, license || null]
    );

    return res.status(201).json({ 
        success: true, 
        driver_id: result.insertId, 
        password: password, 
        message: "Driver added successfully" 
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── GET /api/company/buses ────────────────────────────────
async function getBuses(req, res) {
  try {
    const company_id = req.user.company_id;
    const [rows] = await db.query(
      `SELECT b.*,
              r.start_location, r.end_location,
              d.name AS driver_name, d.phone AS driver_phone
       FROM buses b
       LEFT JOIN routes r              ON b.route_id   = r.route_id
       LEFT JOIN driver_bus_assign dba ON b.bus_id     = dba.bus_id
       LEFT JOIN drivers d             ON dba.driver_id = d.driver_id
       WHERE b.company_id = ?`,
      [company_id]
    );
    return res.json({ success: true, buses: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── GET /api/company/routes ───────────────────────────────
async function getRoutes(req, res) {
  try {
    const company_id = req.user.company_id;
    const [rows] = await db.query(
      "SELECT * FROM routes WHERE company_id = ? ORDER BY route_id ASC",
      [company_id]
    );
    return res.json({ success: true, routes: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── GET /api/company/driver/bus ───────────────────────────
// Driver gets their assigned bus (called from driver app)
async function getAssignedBus(req, res) {
  try {
    const driver_id = req.user.id;
    const [rows] = await db.query(
      `SELECT b.bus_id, b.bus_number,
              r.start_location, r.end_location, r.route_id
       FROM driver_bus_assign dba
       JOIN buses  b ON dba.bus_id   = b.bus_id
       LEFT JOIN routes r ON b.route_id = r.route_id
       WHERE dba.driver_id = ? LIMIT 1`,
      [driver_id]
    );
    if (!rows.length)
      return res.json({ success: true, bus: null, message: "No bus assigned" });
    return res.json({ success: true, bus: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// ── POST /api/company/buses ──────────────────────────────
async function addBus(req, res) {
  try {
    const company_id = req.user.company_id;
    const { bus_number, model, capacity, route_id } = req.body;

    if (!bus_number || !model) {
      return res.status(400).json({ success: false, error: "Bus number and model are required." });
    }

    const [result] = await db.query(
      "INSERT INTO buses (company_id, bus_number, model, capacity, route_id, status) VALUES (?, ?, ?, ?, ?, 'active')",
      [company_id, bus_number, model, capacity || 40, route_id || null]
    );

    return res.status(201).json({
      success: true,
      bus_id: result.insertId,
      message: "Bus added successfully"
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getDashboard, getDrivers, addDriver, getBuses, getRoutes, getAssignedBus, addBus };
