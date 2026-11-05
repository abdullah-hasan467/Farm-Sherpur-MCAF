// import serverless from "serverless-http";
// import { connectLambda, getStore } from "@netlify/blobs";
// import { createApp, blobsStore } from "../../server/app.js";
// import team from "../../data/team.json";
// import farm from "../../data/farm-data.json";
// // The database snapshot is bundled at deploy time, so the team can log in and view everything immediately.
// const at =
//   typeof __DEPLOYED_AT__ !== "undefined"
//     ? __DEPLOYED_AT__
//     : /^\d{4}-/.test(farm.rev || "")
//       ? farm.rev
//       : "1970-01-01T00:00:00.000Z";
// let tables = farm.tables;
// if (JSON.stringify(tables).length > 5e6)
//   tables = Object.fromEntries(
//     Object.entries(tables).map(([k, v]) => [
//       k,
//       k === "content" ? v : v.map((r) => (r.photos ? { ...r, photos: [] } : r)),
//     ]),
//   );
// const seed = {
//   at,
//   tables,
//   lists: farm.lists || [],
//   settings: { ...farm.settings, logo: "" },
// };
// const app = createApp({
//   store: blobsStore(getStore),
//   secret: process.env.SESSION_SECRET,
//   ownerKey: process.env.OWNER_KEY,
//   team,
//   seed,
// });
// const run = serverless(app, { basePath: "/.netlify/functions/api" });
// export const handler = async (event, context) => {
//   try {
//     connectLambda(event);
//   } catch {}
//   return run(event, context);
// };

// // Hasan
