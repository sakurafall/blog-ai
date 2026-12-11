import { db } from "../packages/database/db.js";

async function main() {
  const posts = await db.orm.public.Post.all();

  console.log("posts:", posts);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});