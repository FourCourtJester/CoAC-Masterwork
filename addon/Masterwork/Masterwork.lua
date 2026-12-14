-- Masterwork: copies the logged-in character as a Masterwork gear planner link, and turns the
-- combat log on and off.
--
-- /masterwork and /mw are the same command:
--   /mw copy             the link: race, current spec and its learned talents, gear with rolls
--                        and enchants, and what's up on the character (its own buffs, its form,
--                        its weapons' oils) for the planner's conditionals and consumables. No
--                        weights. /mw generate does the same.
--   /mw probe            what the client's API returns, for working on this add-on.
--   /mw stats            the game's character sheet, buffs and form, beside the link: for
--                        checking the planner's numbers.
--   /mw start            turns the combat log on (what /combatlog does), for Hourglass.
--   /mw stop             turns it off and says where the game wrote it.
--   /mw log              a stopwatch window with a Start/Stop button for the combat log.
--   /mw                  lists these.
--
-- The link format is the planner's share link; docs/addon.md in the Masterwork repository has
-- the details. The add-on carries no game data: the planner translates class and race tokens and
-- SpellItemEnchantment IDs, so a data refresh never needs a new add-on release.

-- Keep in step with REPO_URL in src/data/links.ts.
local SITE = "https://fourcourtjester.github.io/CoAC-Masterwork/"

-- The planner computes everything at this level (CharacterData.level).
local PLANNER_LEVEL = 60

-- Talents are found by asking about every CharacterAdvancement entry ID up to this one. The
-- planner's data tops out near 72,400.
local MAX_ENTRY_ID = 100000

-- Inventory slots in the planner's GEAR_SLOTS order: head, neck, shoulder, back, chest, wrist,
-- hands, waist, legs, feet, finger 1 and 2, trinket 1 and 2, main hand, off hand, ranged. Shirt
-- (4) and tabard (19) are left out.
local GEAR_SLOTS = { 1, 2, 3, 15, 5, 9, 10, 6, 7, 8, 11, 12, 13, 14, 16, 17, 18 }

local function chat(text)
  DEFAULT_CHAT_FRAME:AddMessage("|cff66ccffMasterwork:|r " .. text)
end

-- Percent-encodes a string's UTF-8 bytes for a URL.
local function encode(text)
  return (text:gsub("[^%w%-%._~]", function(c)
    return string.format("%%%02X", c:byte())
  end))
end

-- Calls a C_CharacterAdvancement function if the client has it. Returns ok and its results.
local function advancement(name, ...)
  local api = C_CharacterAdvancement
  if type(api) ~= "table" or type(api[name]) ~= "function" then return false end
  return pcall(api[name], ...)
end

-- ---------------------------------------------------------------------------------------------
-- Reading the character

-- The fields of an item link's string: item:ID:enchant:gem1:gem2:gem3:gem4:suffix:unique:level.
local function itemFields(link)
  local itemString = link and link:match("item:([%-%d:]+)")
  if not itemString then return nil end
  local fields = {}
  for value in (itemString .. ":"):gmatch("([^:]*):") do
    fields[#fields + 1] = tonumber(value) or 0
  end
  return fields
end

-- One slot of `g`: `item-roll*enchantment`, or "" for an empty slot.
local function gearSlot(slot)
  local fields = itemFields(GetInventoryItemLink("player", slot))
  if not fields or not fields[1] or fields[1] == 0 then return "" end
  local text = tostring(fields[1])
  local suffix = fields[7] or 0
  -- Positive: an ItemRandomProperties ID; negative: an ItemRandomSuffix ID. The planner's roll
  -- IDs are these without the sign.
  if suffix ~= 0 then text = text .. "-" .. math.abs(suffix) end
  -- A SpellItemEnchantment ID; `*` tells the planner to translate it to the enchant's spell.
  local enchant = fields[2] or 0
  if enchant ~= 0 then text = text .. "*" .. enchant end
  return text
end

local function gearParam()
  local slots = {}
  for i, slot in ipairs(GEAR_SLOTS) do slots[i] = gearSlot(slot) end
  while #slots > 0 and slots[#slots] == "" do slots[#slots] = nil end
  return table.concat(slots, ".")
end

-- The active spec's ID. GetActiveChrSpec's shape isn't confirmed yet (see /masterwork probe), so
-- take a number, or a table with an ID field.
local function activeSpec()
  local ok, spec = advancement("GetActiveChrSpec")
  if not ok then return nil end
  if type(spec) == "table" then
    spec = spec.ID or spec.Id or spec.id or spec.SpecID or spec.specID
  end
  spec = tonumber(spec)
  if spec and spec > 0 then return spec end
  return nil
end

-- Learned talents as entry ID and rank. The planner keeps ranks 1-5 of its own talents and
-- ignores other entries, so known abilities slipping in is harmless.
local function learnedTalents()
  local api = C_CharacterAdvancement
  if type(api) ~= "table" then return nil end
  local byRank = type(api.GetTalentRankByID) == "function" and api.GetTalentRankByID
  local isKnown = type(api.IsKnownID) == "function" and api.IsKnownID
  if not byRank and not isKnown then return nil end
  local talents = {}
  for id = 1, MAX_ENTRY_ID do
    local rank
    if byRank then
      local ok, value = pcall(byRank, id)
      rank = ok and tonumber(value) or 0
    else
      local ok, known = pcall(isKnown, id)
      rank = (ok and known) and 1 or 0
    end
    if rank > 0 then
      if rank > 5 then rank = 5 end
      talents[#talents + 1] = { id = id, rank = rank }
    end
  end
  return talents
end

-- The spell IDs of the buffs the character cast on itself (stances, its own buffs, a flask, Well
-- Fed), dot-separated: the planner matches them to its conditionals and consumables.
local function aurasParam()
  local ids, seen = {}, {}
  for i = 1, 40 do
    local name, _, _, _, _, _, _, caster, _, _, spellId = UnitBuff("player", i)
    if not name then break end
    if caster == "player" and spellId and not seen[spellId] then
      seen[spellId] = true
      ids[#ids + 1] = spellId
    end
  end
  return table.concat(ids, ".")
end

-- A hidden tooltip, for reading a weapon's temporary enchant: the API gives no ID for it.
local scanTip

-- The temporary enchant (an oil or stone) on an inventory slot, as its tooltip's green line names
-- it without the time left: "Brilliant Wizard Oil (29 min)" gives "Brilliant Wizard Oil". A
-- labelled green line ("Use: ... (2 Min Cooldown)") isn't one.
local function tempEnchantName(slot)
  if not scanTip then
    scanTip = CreateFrame("GameTooltip", "MasterworkScanTooltip", nil, "GameTooltipTemplate")
  end
  scanTip:SetOwner(WorldFrame, "ANCHOR_NONE")
  scanTip:ClearLines()
  scanTip:SetInventoryItem("player", slot)
  local found
  for i = 2, scanTip:NumLines() do
    local line = _G["MasterworkScanTooltipTextLeft" .. i]
    local text = line and line:GetText()
    if text then
      local r, g, b = line:GetTextColor()
      local named = text:match("^(.+) %(%d+ [^%)]*%)$")
      if named and not named:find(": ", 1, true) and r < 0.1 and g > 0.9 and b < 0.1 then
        found = named
        break
      end
    end
  end
  scanTip:Hide()
  return found
end

local function talentParam(talents)
  local parts = {}
  for i, talent in ipairs(talents) do parts[i] = talent.id .. "-" .. talent.rank end
  return table.concat(parts, "_")
end

-- Builds the link. Returns the link and a list of warnings for the window.
local function buildLink()
  local warnings = {}
  local parts = {}

  local name = UnitName("player")
  if name and name ~= "" then parts[#parts + 1] = "n=" .. encode(name) end

  local _, classToken = UnitClass("player")
  if classToken then
    parts[#parts + 1] = "c=" .. encode(classToken)
  else
    warnings[#warnings + 1] = "Couldn't read your class."
  end

  local _, raceToken = UnitRace("player")
  if raceToken then
    parts[#parts + 1] = "r=" .. encode(raceToken)
  else
    warnings[#warnings + 1] = "Couldn't read your race."
  end

  local spec = activeSpec()
  if spec then
    parts[#parts + 1] = "s=" .. spec
  else
    warnings[#warnings + 1] = "Couldn't read your spec; pick it in the planner."
  end

  local gear = gearParam()
  if gear ~= "" then parts[#parts + 1] = "g=" .. gear end

  local talents = learnedTalents()
  if talents == nil then
    warnings[#warnings + 1] = "Couldn't read your talents; set them in the planner."
  elseif #talents > 0 then
    parts[#parts + 1] = "t=" .. talentParam(talents)
  end

  -- What's up: the planner switches these on in its conditionals and consumables.
  parts[#parts + 1] = "a=" .. aurasParam()
  local formId = GetShapeshiftFormID and GetShapeshiftFormID()
  if formId and formId > 0 then parts[#parts + 1] = "f=" .. formId end
  local hasMain, _, _, hasOff = GetWeaponEnchantInfo()
  local mainOil = hasMain and tempEnchantName(16)
  if mainOil then parts[#parts + 1] = "wm=" .. encode(mainOil) end
  local offOil = hasOff and tempEnchantName(17)
  if offOil then parts[#parts + 1] = "wo=" .. encode(offOil) end
  -- GetWeaponEnchantInfo leaves out the ranged slot: its tooltip alone says (a Ranger's coating).
  local rangedOil = tempEnchantName(18)
  if rangedOil then parts[#parts + 1] = "wr=" .. encode(rangedOil) end

  parts[#parts + 1] = "src=addon"

  local level = UnitLevel("player")
  if level ~= PLANNER_LEVEL then
    warnings[#warnings + 1] = string.format(
      "You're level %d; the planner computes stats at level %d.", level or 0, PLANNER_LEVEL)
  end

  return SITE .. "#/?" .. table.concat(parts, "&"), warnings
end

-- ---------------------------------------------------------------------------------------------
-- The probe

-- A short, one-line description of any value.
local function describe(value, depth)
  if type(value) ~= "table" then return tostring(value) end
  depth = depth or 0
  local count, shown = 0, {}
  for k, v in pairs(value) do
    count = count + 1
    if count <= 8 then
      local inner = (depth < 1) and describe(v, depth + 1) or (type(v) == "table" and "{...}" or tostring(v))
      shown[#shown + 1] = tostring(k) .. "=" .. inner
    end
  end
  local more = count > 8 and string.format(", ... %d keys", count) or ""
  return "{" .. table.concat(shown, ", ") .. more .. "}"
end

-- Every result of a pcall, described.
local function describeResults(ok, ...)
  if not ok then return "error: " .. tostring((...)) end
  local n = select("#", ...)
  if n == 0 then return "(nothing)" end
  local out = {}
  for i = 1, n do out[i] = describe((select(i, ...))) end
  return table.concat(out, " | ")
end

local function sortedKeys(t)
  local keys = {}
  for k in pairs(t) do keys[#keys + 1] = tostring(k) end
  table.sort(keys)
  return keys
end

local function probeLines()
  local lines = {}
  local function add(text) lines[#lines + 1] = text end

  local version, build, date, toc = GetBuildInfo()
  add(string.format("Client: %s build %s (%s), interface %s", tostring(version), tostring(build),
    tostring(date), tostring(toc)))
  add("Add-on version: " .. tostring(GetAddOnMetadata("Masterwork", "Version")))

  local className, classToken = UnitClass("player")
  local raceName, raceToken = UnitRace("player")
  add(string.format("Class: %s / %s", tostring(className), tostring(classToken)))
  add(string.format("Race: %s / %s", tostring(raceName), tostring(raceToken)))
  add("Level: " .. tostring(UnitLevel("player")))

  -- Other C_ namespaces the client has.
  local namespaces = {}
  for k, v in pairs(_G) do
    if type(k) == "string" and k:match("^C_") and type(v) == "table" then namespaces[#namespaces + 1] = k end
  end
  table.sort(namespaces)
  add("C_ namespaces: " .. (#namespaces > 0 and table.concat(namespaces, ", ") or "none"))

  local api = C_CharacterAdvancement
  if type(api) ~= "table" then
    add("C_CharacterAdvancement: " .. type(api))
  else
    local functions = {}
    for _, k in ipairs(sortedKeys(api)) do
      functions[#functions + 1] = type(api[k]) == "function" and k or (k .. " (" .. type(api[k]) .. ")")
    end
    add("C_CharacterAdvancement: " .. table.concat(functions, ", "))
    add("GetActiveChrSpec(): " .. describeResults(advancement("GetActiveChrSpec")))
    -- Getters that might list the known entries, called with no arguments.
    for _, k in ipairs(sortedKeys(api)) do
      if type(api[k]) == "function" and k:match("^Get") and (k:match("Known") or k:match("Entries")
          or k:match("Learned") or k:match("Talents")) then
        add(k .. "(): " .. describeResults(pcall(api[k])))
      end
    end
    local talents = learnedTalents()
    if talents then
      local first = {}
      for i = 1, math.min(#talents, 12) do first[i] = talents[i].id .. "-" .. talents[i].rank end
      add(string.format("Known entries by ID loop: %d; first: %s", #talents, table.concat(first, " ")))
    end
  end

  for _, slot in ipairs({ 1, 5, 16 }) do
    local link = GetInventoryItemLink("player", slot)
    add(string.format("Slot %d link: %s", slot, link and link:gsub("|", "||") or "empty"))
  end

  add("GetWeaponEnchantInfo(): " .. describeResults(pcall(GetWeaponEnchantInfo)))
  for _, slot in ipairs({ 16, 17, 18 }) do
    add(string.format("Slot %d temporary enchant: %s", slot, tostring(tempEnchantName(slot))))
  end

  add("Link: " .. (buildLink()))
  return lines
end

-- ---------------------------------------------------------------------------------------------
-- The character sheet, for checking the planner's numbers

-- A global API function's results, described; "missing" if the client doesn't have it.
local function api(name, ...)
  local fn = _G[name]
  if type(fn) ~= "function" then return "missing" end
  return describeResults(pcall(fn, ...))
end

-- Combat rating indices (CR_* in the 3.3.5 UI), by the names the planner uses.
local RATINGS = {
  { "defense", 2 }, { "dodge", 3 }, { "parry", 4 }, { "block", 5 }, { "hitMelee", 6 },
  { "hitRanged", 7 }, { "hitSpell", 8 }, { "critMelee", 9 }, { "critRanged", 10 },
  { "critSpell", 11 }, { "hasteMelee", 18 }, { "hasteRanged", 19 }, { "hasteSpell", 20 },
  { "expertise", 24 }, { "armorPenetration", 25 },
}

local STAT_NAMES = { "Strength", "Agility", "Stamina", "Intellect", "Spirit" }

local function statsLines()
  local lines = {}
  local function add(text) lines[#lines + 1] = text end

  add("Level: " .. tostring(UnitLevel("player")))
  -- UnitStat: base (class and race), total, from gear and buffs, and lost to debuffs.
  for i, name in ipairs(STAT_NAMES) do
    add(name .. " (base, total, plus, minus): " .. api("UnitStat", "player", i))
  end
  add("Health: " .. api("UnitHealthMax", "player") .. ", mana: " .. api("UnitManaMax", "player"))
  add("Armor (base, effective, armor, plus, minus): " .. api("UnitArmor", "player"))
  add("Attack power (base, plus, minus): " .. api("UnitAttackPower", "player"))
  add("Ranged attack power (base, plus, minus): " .. api("UnitRangedAttackPower", "player"))
  add("Spell power (nature, healing): " .. api("GetSpellBonusDamage", 4) .. ", " .. api("GetSpellBonusHealing"))
  add("Crit (melee, ranged, spell nature): " .. api("GetCritChance") .. ", " .. api("GetRangedCritChance")
    .. ", " .. api("GetSpellCritChance", 4))
  add("Dodge, parry, block: " .. api("GetDodgeChance") .. ", " .. api("GetParryChance") .. ", "
    .. api("GetBlockChance"))
  add("Defense (base, modifier): " .. api("UnitDefense", "player"))
  add("Expertise: " .. api("GetExpertise") .. "; hit from effects (melee, spell): " .. api("GetHitModifier")
    .. ", " .. api("GetSpellHitModifier"))
  add("Mana regen (not casting, casting), per second: " .. api("GetManaRegen"))

  local ratings = {}
  for _, rating in ipairs(RATINGS) do
    local okRating, points = pcall(GetCombatRating, rating[2])
    local okBonus, percent = pcall(GetCombatRatingBonus, rating[2])
    if okRating and points and points ~= 0 then
      ratings[#ratings + 1] = string.format("%s %s (%.2f)", rating[1], tostring(points),
        okBonus and tonumber(percent) or 0)
    end
  end
  add("Ratings (points, percent): " .. (#ratings > 0 and table.concat(ratings, ", ") or "none"))

  -- The form, and every aura on the character with its spell ID: the planner counts none of them
  -- unless they're its talents' conditionals or its consumables.
  local form = GetShapeshiftForm and GetShapeshiftForm() or 0
  local formName = "none"
  if form and form > 0 and GetShapeshiftFormInfo then
    local _, name = GetShapeshiftFormInfo(form)
    formName = tostring(name) .. " (" .. form .. ")"
  end
  add("Form: " .. formName)
  for i = 1, 40 do
    local name, _, _, count, _, duration, _, caster, _, _, spellId = UnitBuff("player", i)
    if not name then break end
    add(string.format("Buff: %s (%s)%s, %s, from %s", name, tostring(spellId),
      (count and count > 1) and (" x" .. count) or "",
      (duration and duration > 0) and (duration .. "s") or "no duration", tostring(caster)))
  end
  for i = 1, 40 do
    local name, _, _, count, _, _, _, _, _, _, spellId = UnitDebuff("player", i)
    if not name then break end
    add(string.format("Debuff: %s (%s)%s", name, tostring(spellId), (count and count > 1) and (" x" .. count) or ""))
  end

  add("Link: " .. (buildLink()))
  return lines
end

-- ---------------------------------------------------------------------------------------------
-- The window

local window

local function createWindow()
  local frame = CreateFrame("Frame", "MasterworkFrame", UIParent)
  frame:SetWidth(560)
  frame:SetHeight(260)
  frame:SetPoint("CENTER")
  frame:SetFrameStrata("DIALOG")
  frame:SetBackdrop({
    bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
    edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
    tile = true, tileSize = 32, edgeSize = 32,
    insets = { left = 11, right = 12, top = 12, bottom = 11 },
  })
  frame:EnableMouse(true)
  frame:SetMovable(true)
  frame:RegisterForDrag("LeftButton")
  frame:SetScript("OnDragStart", frame.StartMoving)
  frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
  frame:Hide()
  -- Escape closes it.
  tinsert(UISpecialFrames, "MasterworkFrame")

  local title = frame:CreateFontString(nil, "ARTWORK", "GameFontNormalLarge")
  title:SetPoint("TOP", 0, -18)
  title:SetText("Masterwork")

  local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
  close:SetPoint("TOPRIGHT", -6, -6)

  local hint = frame:CreateFontString(nil, "ARTWORK", "GameFontHighlight")
  hint:SetPoint("TOPLEFT", 20, -44)
  hint:SetPoint("TOPRIGHT", -20, -44)
  hint:SetJustifyH("LEFT")
  frame.hint = hint

  local scroll = CreateFrame("ScrollFrame", "MasterworkScroll", frame, "UIPanelScrollFrameTemplate")
  scroll:SetPoint("TOPLEFT", 20, -66)
  scroll:SetPoint("BOTTOMRIGHT", -40, 52)

  local edit = CreateFrame("EditBox", nil, scroll)
  edit:SetMultiLine(true)
  edit:SetAutoFocus(false)
  edit:SetFontObject(ChatFontNormal)
  edit:SetWidth(490)
  edit:SetScript("OnEscapePressed", function() frame:Hide() end)
  -- Read-only: put back the text if it's typed over, and keep it selected.
  edit:SetScript("OnTextChanged", function(self)
    if frame.text and self:GetText() ~= frame.text then
      self:SetText(frame.text)
      self:HighlightText()
    end
  end)
  edit:SetScript("OnEditFocusGained", function(self) self:HighlightText() end)
  edit:SetScript("OnMouseUp", function(self) self:HighlightText() end)
  scroll:SetScrollChild(edit)
  frame.edit = edit

  local warnings = frame:CreateFontString(nil, "ARTWORK", "GameFontNormalSmall")
  warnings:SetPoint("BOTTOMLEFT", 20, 18)
  warnings:SetPoint("BOTTOMRIGHT", -20, 18)
  warnings:SetJustifyH("LEFT")
  warnings:SetTextColor(1, 0.82, 0)
  frame.warnings = warnings

  return frame
end

local function show(hint, text, warnings)
  window = window or createWindow()
  window.hint:SetText(hint)
  window.warnings:SetText(warnings and table.concat(warnings, "  ") or "")
  window.text = text
  window.edit:SetText(text)
  window:Show()
  window.edit:SetFocus()
  window.edit:HighlightText()
end

-- ---------------------------------------------------------------------------------------------
-- The combat log

-- Where the game writes the log, relative to the game folder.
local LOG_FILE = "Logs\\WoWCombatLog.txt"

-- When the log was turned on, as time(): saved so a /reload keeps the stopwatch going. Cleared
-- whenever the log is found off.
MasterworkDB = MasterworkDB or {}

local function logging()
  return LoggingCombat() and true or false
end

-- Seconds as m:ss, or h:mm:ss from an hour.
local function clock(seconds)
  seconds = math.max(0, math.floor(seconds or 0))
  local h, m, s = math.floor(seconds / 3600), math.floor(seconds % 3600 / 60), seconds % 60
  if h > 0 then return string.format("%d:%02d:%02d", h, m, s) end
  return string.format("%d:%02d", m, s)
end

-- Seconds since the log went on, or nil when it's off. A log turned on some other way (/combatlog)
-- counts from when the add-on first saw it.
local function logElapsed()
  if not logging() then
    MasterworkDB.logStart = nil
    return nil
  end
  if not MasterworkDB.logStart then MasterworkDB.logStart = time() end
  return time() - MasterworkDB.logStart
end

local function startLog()
  if logging() then
    chat("The combat log is already on (" .. clock(logElapsed()) .. "). /mw stop turns it off.")
    return
  end
  LoggingCombat(true)
  if not logging() then
    chat("The game didn't turn the combat log on. Try /combatlog.")
    return
  end
  MasterworkDB.logStart = time()
  chat("Combat log on: the game writes your fights to " .. LOG_FILE .. " in your game folder. "
    .. "/mw stop turns it off.")
end

local function stopLog()
  if not logging() then
    MasterworkDB.logStart = nil
    chat("The combat log isn't on. /mw start turns it on.")
    return
  end
  local elapsed = logElapsed()
  LoggingCombat(false)
  MasterworkDB.logStart = nil
  chat("Combat log off after " .. clock(elapsed) .. ".")
  chat("Your log is " .. LOG_FILE .. " in your game folder: the folder with the game's .exe, "
    .. "next to Interface and WTF. The game only finishes writing it once the log is off.")
  chat("Each log is added to the end of the same file, so move or rename it before your next "
    .. "one to keep them apart. Send it with your character's link (/mw copy).")
end

local logWindow

local function refreshLogWindow()
  local elapsed = logElapsed()
  if elapsed then
    logWindow.time:SetText(clock(elapsed))
    logWindow.time:SetTextColor(0.1, 1, 0.1)
    logWindow.status:SetText("Logging to " .. LOG_FILE)
    logWindow.button:SetText("Stop")
  else
    logWindow.time:SetText(clock(0))
    logWindow.time:SetTextColor(0.6, 0.6, 0.6)
    logWindow.status:SetText("The combat log is off.")
    logWindow.button:SetText("Start")
  end
end

local function createLogWindow()
  local frame = CreateFrame("Frame", "MasterworkLogFrame", UIParent)
  frame:SetWidth(260)
  frame:SetHeight(150)
  frame:SetPoint("CENTER", 0, 200)
  frame:SetFrameStrata("DIALOG")
  frame:SetBackdrop({
    bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
    edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
    tile = true, tileSize = 32, edgeSize = 32,
    insets = { left = 11, right = 12, top = 12, bottom = 11 },
  })
  frame:EnableMouse(true)
  frame:SetMovable(true)
  frame:RegisterForDrag("LeftButton")
  frame:SetScript("OnDragStart", frame.StartMoving)
  frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
  frame:Hide()

  local title = frame:CreateFontString(nil, "ARTWORK", "GameFontNormal")
  title:SetPoint("TOP", 0, -18)
  title:SetText("Masterwork combat log")

  local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
  close:SetPoint("TOPRIGHT", -6, -6)

  local timeText = frame:CreateFontString(nil, "ARTWORK", "GameFontNormalHuge")
  timeText:SetPoint("TOP", 0, -42)
  frame.time = timeText

  local status = frame:CreateFontString(nil, "ARTWORK", "GameFontHighlightSmall")
  status:SetPoint("TOP", 0, -78)
  frame.status = status

  local button = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
  button:SetWidth(100)
  button:SetHeight(24)
  button:SetPoint("BOTTOM", 0, 20)
  button:SetScript("OnClick", function()
    if logging() then stopLog() else startLog() end
    refreshLogWindow()
  end)
  frame.button = button

  -- The log can be turned on or off by /combatlog or a macro too, so keep checking.
  local wait = 0
  frame:SetScript("OnUpdate", function(_, delta)
    wait = wait - delta
    if wait > 0 then return end
    wait = 0.25
    refreshLogWindow()
  end)

  return frame
end

local function toggleLogWindow()
  logWindow = logWindow or createLogWindow()
  if logWindow:IsShown() then
    logWindow:Hide()
  else
    refreshLogWindow()
    logWindow:Show()
  end
end

-- ---------------------------------------------------------------------------------------------
-- Slash command

SLASH_MASTERWORK1 = "/masterwork"
SLASH_MASTERWORK2 = "/mw"
SlashCmdList["MASTERWORK"] = function(message)
  local command = (message or ""):lower():match("^%s*(%S*)")
  if command == "probe" then
    show("Press Ctrl+C to copy, and send it to the planner's developers.", table.concat(probeLines(), "\n"))
  elseif command == "stats" then
    show("Press Ctrl+C to copy, and send it to the planner's developers.", table.concat(statsLines(), "\n"))
  elseif command == "copy" or command == "generate" then
    local link, warnings = buildLink()
    show("Press Ctrl+C to copy, then open the link in your browser.", link, warnings)
  elseif command == "start" then
    startLog()
  elseif command == "stop" then
    stopLog()
  elseif command == "log" then
    toggleLogWindow()
  else
    chat("/mw copy (or /masterwork copy) copies your character as a planner link.")
    chat("/mw start and /mw stop turn the combat log on and off; /mw log opens a stopwatch for it.")
    chat("/mw stats copies your character sheet; /mw probe lists what the client's API returns.")
  end
end
