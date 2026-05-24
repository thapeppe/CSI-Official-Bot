import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "csi.db.json");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

interface DbSchema {
  teams: Record<string, Record<string, unknown>>;
  players: Record<string, Record<string, unknown>>;
  contracts: Record<string, Record<string, unknown>>;
  transfers: Record<string, Record<string, unknown>>;
  matches: Record<string, Record<string, unknown>>;
  match_events: Record<string, Record<string, unknown>>;
  sanctions: Record<string, Record<string, unknown>>;
  automod_config: Record<string, Record<string, unknown>>;
  mod_logs: Record<string, Record<string, unknown>>;
}

const defaultDb: DbSchema = {
  teams: {},
  players: {},
  contracts: {},
  transfers: {},
  matches: {},
  match_events: {},
  sanctions: {},
  automod_config: {},
  mod_logs: {},
};

function load(): DbSchema {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, "utf-8")) as DbSchema;
    }
  } catch {
    // corrupted, start fresh
  }
  return { ...defaultDb };
}

function save(data: DbSchema): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function now(): number {
  return Math.floor(Date.now() / 1000);
}

const db = {
  data: load(),

  reload() {
    this.data = load();
  },

  persist() {
    save(this.data);
  },

  // ── Teams ──────────────────────────────────────────────────────────────────

  getTeam(id: string): Record<string, unknown> | undefined {
    return this.data.teams[id];
  },

  getTeamByNameOrAbbr(query: string): Record<string, unknown> | undefined {
    const q = query.toLowerCase();
    return Object.values(this.data.teams).find(
      (t) =>
        (t["name"] as string).toLowerCase().includes(q) ||
        (t["abbreviation"] as string).toLowerCase().includes(q),
    );
  },

  getTeamByExactNameOrAbbr(name: string, abbr: string): Record<string, unknown> | undefined {
    return Object.values(this.data.teams).find(
      (t) =>
        (t["name"] as string).toLowerCase() === name.toLowerCase() ||
        (t["abbreviation"] as string).toLowerCase() === abbr.toLowerCase(),
    );
  },

  createTeam(id: string, name: string, abbreviation: string, budget: number, managerId: string | null): void {
    this.data.teams[id] = {
      id, name, abbreviation, budget, manager_id: managerId, captain_id: null,
      wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0, points: 0,
      created_at: now(),
    };
    this.persist();
  },

  updateTeam(id: string, updates: Record<string, unknown>): void {
    if (!this.data.teams[id]) return;
    this.data.teams[id] = { ...this.data.teams[id], ...updates };
    this.persist();
  },

  getAllTeams(): Record<string, unknown>[] {
    return Object.values(this.data.teams).sort((a, b) => {
      const pa = (a["wins"] as number) * 3 + (a["draws"] as number);
      const pb = (b["wins"] as number) * 3 + (b["draws"] as number);
      if (pb !== pa) return pb - pa;
      const gda = (a["goals_for"] as number) - (a["goals_against"] as number);
      const gdb = (b["goals_for"] as number) - (b["goals_against"] as number);
      return gdb - gda;
    });
  },

  // ── Players ────────────────────────────────────────────────────────────────

  getPlayerByDiscordId(discordId: string): Record<string, unknown> | undefined {
    return Object.values(this.data.players).find((p) => p["discord_id"] === discordId);
  },

  getPlayerById(id: string): Record<string, unknown> | undefined {
    return this.data.players[id];
  },

  createPlayer(id: string, discordId: string, username: string, teamId: string | null, role: string): void {
    this.data.players[id] = {
      id, discord_id: discordId, username, team_id: teamId, role,
      rating: 70, goals: 0, assists: 0, yellow_cards: 0, red_cards: 0,
      joined_at: now(),
    };
    this.persist();
  },

  updatePlayer(id: string, updates: Record<string, unknown>): void {
    if (!this.data.players[id]) return;
    this.data.players[id] = { ...this.data.players[id], ...updates };
    this.persist();
  },

  getPlayersByTeam(teamId: string): Record<string, unknown>[] {
    return Object.values(this.data.players).filter((p) => p["team_id"] === teamId);
  },

  // ── Contracts ──────────────────────────────────────────────────────────────

  createContract(id: string, playerId: string, teamId: string, salary: number, endDate: number): void {
    this.data.contracts[id] = {
      id, player_id: playerId, team_id: teamId, salary, end_date: endDate,
      status: "active", created_at: now(),
    };
    this.persist();
  },

  terminatePlayerContracts(playerId: string): void {
    Object.values(this.data.contracts).forEach((c) => {
      if (c["player_id"] === playerId && c["status"] === "active") {
        (this.data.contracts[c["id"] as string] as Record<string, unknown>)["status"] = "terminated";
      }
    });
    this.persist();
  },

  getActiveContractsByTeam(teamId: string): Record<string, unknown>[] {
    return Object.values(this.data.contracts).filter(
      (c) => c["team_id"] === teamId && c["status"] === "active",
    );
  },

  // ── Transfers ──────────────────────────────────────────────────────────────

  createTransfer(id: string, playerId: string, fromTeamId: string | null, toTeamId: string, fee: number, requestedBy: string, confirmedBy: string): void {
    this.data.transfers[id] = {
      id, player_id: playerId, from_team_id: fromTeamId, to_team_id: toTeamId,
      fee, status: "completed", requested_by: requestedBy, confirmed_by: confirmedBy,
      created_at: now(), completed_at: now(),
    };
    this.persist();
  },

  // ── Matches ────────────────────────────────────────────────────────────────

  getMatch(id: string): Record<string, unknown> | undefined {
    return Object.values(this.data.matches).find((m) => (m["id"] as string).startsWith(id));
  },

  createMatch(id: string, homeTeamId: string, awayTeamId: string, refereeId: string | null, matchday: number): void {
    this.data.matches[id] = {
      id, home_team_id: homeTeamId, away_team_id: awayTeamId,
      referee_id: refereeId, home_score: null, away_score: null,
      status: "scheduled", matchday, played_at: null, created_at: now(),
    };
    this.persist();
  },

  updateMatch(id: string, updates: Record<string, unknown>): void {
    if (!this.data.matches[id]) return;
    this.data.matches[id] = { ...this.data.matches[id], ...updates };
    this.persist();
  },

  // ── Match Events ───────────────────────────────────────────────────────────

  createMatchEvent(id: string, matchId: string, playerId: string, eventType: string, minute: number | null, description: string | null): void {
    this.data.match_events[id] = {
      id, match_id: matchId, player_id: playerId, event_type: eventType,
      minute, description, created_at: now(),
    };
    this.persist();
  },

  // ── Sanctions ──────────────────────────────────────────────────────────────

  createSanction(id: string, playerId: string, matchId: string | null, type: string, reason: string, durationDays: number, issuedBy: string): void {
    this.data.sanctions[id] = {
      id, player_id: playerId, match_id: matchId, type, reason,
      duration_days: durationDays, issued_by: issuedBy, active: 1, created_at: now(),
    };
    this.persist();
  },

  getSanctionsByPlayer(playerId: string): Record<string, unknown>[] {
    return Object.values(this.data.sanctions)
      .filter((s) => s["player_id"] === playerId)
      .sort((a, b) => (b["created_at"] as number) - (a["created_at"] as number));
  },

  getActiveSanctionsByPlayer(playerId: string): Record<string, unknown>[] {
    return this.getSanctionsByPlayer(playerId).filter((s) => s["active"] === 1);
  },

  // ── Automod ────────────────────────────────────────────────────────────────

  getAutomodConfig(guildId: string): Record<string, unknown> {
    if (!this.data.automod_config[guildId]) {
      this.data.automod_config[guildId] = {
        guild_id: guildId,
        anti_spam: 1, anti_link: 1, anti_caps: 1, anti_swear: 1,
        log_channel_id: null,
        whitelist_links: [],
        banned_words: [],
        spam_threshold: 5,
        spam_interval: 5000,
        max_caps_percent: 70,
        updated_at: now(),
      };
      this.persist();
    }
    return this.data.automod_config[guildId];
  },

  updateAutomodConfig(guildId: string, updates: Record<string, unknown>): void {
    const config = this.getAutomodConfig(guildId);
    this.data.automod_config[guildId] = { ...config, ...updates, updated_at: now() };
    this.persist();
  },

  // ── Mod Logs ───────────────────────────────────────────────────────────────

  createModLog(id: string, guildId: string, userId: string, action: string, reason: string): void {
    this.data.mod_logs[id] = {
      id, guild_id: guildId, user_id: userId, moderator_id: "BOT",
      action, reason, created_at: now(),
    };
    this.persist();
  },
};

export default db;
export type { DbSchema };
