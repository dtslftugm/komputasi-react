const fs = require('fs');
const vm = require('vm');

try {
  const code = fs.readFileSync('Admin.gs', 'utf8');
  // Simple validation by creating a Script object (parsing syntax)
  new vm.Script(code);
  console.log("SYNTAX VALID");
} catch (e) {
  console.error("SYNTAX ERROR:", e);
  process.exit(1);
}
