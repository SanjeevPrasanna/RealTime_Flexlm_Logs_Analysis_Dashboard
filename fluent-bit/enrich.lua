-- Vendor registry (all known vendors)
local vendors = {
    cadence = true,
    synopsys = true,
    calibre = true,
    altair = true,
    lmgrd = true,
    -- Add all ~30 vendors here
}

-- Per-file date state: source_file -> { date, last_hms, tz }
local file_dates = {}

function month_to_num(mon)
    local months = { Jan=1, Feb=2, Mar=3, Apr=4, May=5, Jun=6, Jul=7, Aug=8, Sep=9, Oct=10, Nov=11, Dec=12 }
    return months[mon] or 1
end

function hms_to_seconds(hms)
    local h, m, s = string.match(hms, "(%d{2}):(%d{2}):(%d{2})")
    if not h then return 0 end
    return tonumber(h)*3600 + tonumber(m)*60 + tonumber(s)
end

function date_add_days(date_str, days)
    if not date_str then return nil end
    local y, m, d = string.match(date_str, "(%d+)-(%d+)-(%d+)")
    if not y then return nil end
    local t = os.time({ year=tonumber(y), month=tonumber(m), day=tonumber(d) + days })
    return os.date("%Y-%m-%d", t)
end

function enrich_record(tag, timestamp, record)
    local line = record["log"] or ""
    local source_file = record["source_file"] or record["filename"] or tag

    -- Extract daemon from (DAEMON) prefix or use parsed field
    local daemon = record["daemon"] or string.match(line, "^%d{2}:%d{2}:%d{2} %(([%w_-]+)%)")
    if not daemon then
        record["_kafka_topic"] = "flexlm.parse-errors"
        record["error_reason"] = "no_daemon_tag"
        return 2, timestamp, record
    end

    -- Validate daemon
    local daemon_lower = string.lower(daemon)
    if not vendors[daemon_lower] then
        record["_kafka_topic"] = "flexlm.parse-errors"
        record["error_reason"] = "unknown_vendor:" .. daemon
        return 2, timestamp, record
    end

    -- Initialize per-file date state
    if not file_dates[source_file] then
        file_dates[source_file] = { date = nil, last_hms = nil, tz = "UTC" }
    end

    local state = file_dates[source_file]

    -- Seed date from Server's System Date and Time banner
    if string.match(line, "Server's System Date and Time:") then
        local full_banner = string.match(line, "Server's System Date and Time: (.+)")
        if full_banner then
            local mon, day, year, tz = string.match(full_banner, "(%a+)%s+(%d+)%s+(%d+)%s+%d+:%d+:%d+%s+(%a+)$")
            if year then
                local month_num = month_to_num(mon)
                local t = os.time({ year = tonumber(year), month = month_num, day = tonumber(day), hour = 0, min = 0, sec = 0 })
                state.date = os.date("%Y-%m-%d", t)
                state.tz = tz or "UTC"
            end
        end
    end

    -- Re-anchor on TIMESTAMP MM/DD/YYYY (most authoritative)
    local m, d, y = string.match(line, "TIMESTAMP%s+(%d{1,2})/(%d{1,2})/(%d{4})")
    if m and d and y then
        state.date = string.format("%04d-%02d-%02d", tonumber(y), tonumber(m), tonumber(d))
    end

    -- Extract HH:MM:SS from line
    local hms = string.match(line, "^(%d{2}:%d{2}:%d{2})")
    if hms then
        -- Check for midnight rollover (fallback only, if no TIMESTAMP)
        if state.last_hms and not m then
            local last_sec = hms_to_seconds(state.last_hms)
            local curr_sec = hms_to_seconds(hms)
            if curr_sec < (last_sec - 3600) then  -- time went backward >1 hour
                state.date = date_add_days(state.date, 1)
            end
        end
        state.last_hms = hms
    end

    -- Construct full event_time
    if state.date and hms then
        record["event_time"] = state.date .. "T" .. hms .. "Z"
    else
        record["event_time"] = os.date("!%Y-%m-%dT%H:%M:%SZ", timestamp)
    end

    -- Determine operation and topic (use parsed field if available)
    local operation = record["operation"] or string.match(line, "(OUT|IN|DENIED|QUEUED|DEQUEUED)")
    if operation then
        record["_kafka_topic"] = "flexlm.usage." .. daemon_lower
        record["operation"] = operation
        record["daemon"] = daemon_lower
        return 2, timestamp, record
    end

    -- System events
    if string.match(line, "TIMESTAMP|Server's System Date|startup|shutdown|rereading|exiting|Vendor daemon|Starting vendor|Reread") then
        record["_kafka_topic"] = "flexlm.system." .. daemon_lower
        record["daemon"] = daemon_lower
        return 2, timestamp, record
    end

    -- Unparsed line
    record["_kafka_topic"] = "flexlm.parse-errors"
    record["error_reason"] = "no_operation_match"
    record["daemon"] = daemon_lower
    return 2, timestamp, record
end
