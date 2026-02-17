const { db } = require("./db");

function getBearerToken(req) {
  const h = req.headers["authorization"] || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : null;
}

function authMiddleware(req, reply, done) {
  const token = getBearerToken(req);
  if (!token) {
    reply.code(401).send({ error: "NO_TOKEN" });
    return;
  }
  const member = db.prepare("SELECT * FROM members WHERE token=?").get(token);
  if (!member) {
    reply.code(401).send({ error: "BAD_TOKEN" });
    return;
  }
  req.member = member;
  done();
}

// PIN placeholder layer: architecture hook for future.
function verifyPinPlaceholder(pin) {
  // NOT IMPLEMENTED on purpose.
  return true;
}

module.exports = { authMiddleware, verifyPinPlaceholder };
