import { createApp } from "./app.js";
import { hasRawg, hasSupabase, hasTmdb, serverConfig } from "./config.js";

const { app } = createApp();

app.listen(serverConfig.port, () => {
  console.log(
    `[MediaVault API] listening on http://127.0.0.1:${serverConfig.port} ` +
      `(mode=${hasSupabase ? "supabase" : "server-store"}, tmdb=${hasTmdb}, rawg=${hasRawg}, jikan/tvmaze/itunes/steam=live)`,
  );
});
