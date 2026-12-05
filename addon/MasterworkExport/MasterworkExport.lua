-- Masterwork Export: copies the logged-in character as a Masterwork gear planner link.
--
--   /masterwork          the link: race, current spec and its learned talents, gear with rolls
--                        and enchants. No conditionals, consumables or weights.
--   /masterwork probe    what the client's API returns, for working on this add-on.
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
  add("Add-on version: " .. tostring(GetAddOnMetadata("MasterworkExport", "Version")))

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

  add("Link: " .. (buildLink()))
  return lines
end

-- ---------------------------------------------------------------------------------------------
-- The window

local window

local function createWindow()
  local frame = CreateFrame("Frame", "MasterworkExportFrame", UIParent)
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
  tinsert(UISpecialFrames, "MasterworkExportFrame")

  local title = frame:CreateFontString(nil, "ARTWORK", "GameFontNormalLarge")
  title:SetPoint("TOP", 0, -18)
  title:SetText("Masterwork Export")

  local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
  close:SetPoint("TOPRIGHT", -6, -6)

  local hint = frame:CreateFontString(nil, "ARTWORK", "GameFontHighlight")
  hint:SetPoint("TOPLEFT", 20, -44)
  hint:SetPoint("TOPRIGHT", -20, -44)
  hint:SetJustifyH("LEFT")
  frame.hint = hint

  local scroll = CreateFrame("ScrollFrame", "MasterworkExportScroll", frame, "UIPanelScrollFrameTemplate")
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
-- Slash command

SLASH_MASTERWORK1 = "/masterwork"
SLASH_MASTERWORK2 = "/mw"
SlashCmdList["MASTERWORK"] = function(message)
  local command = (message or ""):lower():match("^%s*(%S*)")
  if command == "probe" then
    show("Press Ctrl+C to copy, and send it to the planner's developers.", table.concat(probeLines(), "\n"))
  elseif command == "" then
    local link, warnings = buildLink()
    show("Press Ctrl+C to copy, then open the link in your browser.", link, warnings)
  else
    chat("/masterwork copies your character as a planner link. /masterwork probe lists what the client's API returns.")
  end
end
