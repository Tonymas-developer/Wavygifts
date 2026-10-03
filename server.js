const app = require("./backend/app");
const connectDB = require("./backend/config/db");
const env = require("./backend/config/env");

(async () => {
  await connectDB();
  app.listen(env.port, () => {
    console.log(`\n  Wavygifts backend running at ${env.appUrl}`);
    console.log(`  Storefront:  ${env.appUrl}/index.html`);
    console.log(`  Admin panel: ${env.appUrl}/admin\n`);
  });
})();
