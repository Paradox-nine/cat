import app from './src/app.js';
import { env } from './src/config/env.js';

app.listen(env.port, () => {
  console.log(`Smart Catalog is running at http://localhost:${env.port}`);
});
