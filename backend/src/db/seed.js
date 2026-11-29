const { initDatabase } = require("./init");

initDatabase()
  .then(() => {
    console.log("Database seeded successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Failed to seed database:", err.message);
    process.exit(1);
  });
