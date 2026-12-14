BEGIN {
    root = ARGV[1] "/"
    entry = ARGV[2]
    for (i = 3; i < ARGC; i++) {
        selected[ARGV[i]] = 1
        skills = skills (i == 3 ? "" : " ") ARGV[i]
    }
    while ((getline line < (root entry)) > 0) links = links line "\n"
    close(root entry)

    roadmap = selected["roadmap-batch"]
    if (roadmap || selected["batch-tickets"]) {
        tracker("docs/agents/issue-tracker.md", roadmap)
        verification("docs/agents/verification.md")
    }
    if (roadmap) {
        labels("docs/agents/triage-labels.md")
        group("docs/agents/roadmap-group.md")
    }
    if (selected["prototype-harness"]) harness("docs/agents/prototype-harness.md")

    if (missing) {
        print missing " required name(s) missing or unfilled for: " skills
        exit 1
    }
    print "contract satisfied for: " skills
    exit 0
}

function fail(message) {
    print "MISSING  " message
    missing++
}

# Examples may contain issue templates and FILL markers, but cannot declare guide sections.
function guide(file,    path, status, n, line, heading, fence, bullet, op) {
    path = root file
    while ((status = (getline line < path)) > 0) {
        n++
        sub(/[[:space:]]+$/, "", line)
        if (index(line, "<FILL:")) {
            print "UNFILLED " file ":" substr(n ":" line, 1, 90)
            missing++
        }
        if (fence) {
            sub(/^ */, "", line)
            if (index(line, fence) == 1 && (line ~ /^`+$/ || line ~ /^~+$/)) fence = ""
            else examples[file, heading] = examples[file, heading] line "\n"
            continue
        }
        if (match(line, /^ *(```+|~~~+)/)) {
            op = ""
            fence = substr(line, 1, RLENGTH)
            sub(/^ */, "", fence)
            continue
        }
        if (line ~ /^### [0-9]+\. /) numbered[file] = 1
        prose[file] = prose[file] line "\n"
        if (line ~ /^## +/) {
            op = ""
            heading = substr(line, 4)
            sub(/^ +/, "", heading)
            sections[file, heading] = sections[file, heading] "\n"
            continue
        }
        sections[file, heading] = sections[file, heading] line "\n"
        if (heading == "Cloud sessions") continue
        if (line !~ /^[[:space:]]/ || line ~ /^[[:space:]]*[-*+] +/) op = ""
        if (line ~ /^[[:space:]]*[-*+] +\*\*/) {
            bullet = line
            sub(/^[[:space:]]*[-*+] +\*\*/, "", bullet)
            if (match(bullet, /\*\*/)) op = substr(bullet, 1, RSTART-1)
        }
        if (op) operations[file, op] = operations[file, op] line "\n"
    }
    close(path)
    if (status < 0) {
        fail(file " (the guide is absent)")
        return 0
    }
    if (!linked(file)) fail(file ": a link from " entry)
    return 1
}

function linked(file,    rest, pos, before, after) {
    rest = links
    while ((pos = index(rest, file))) {
        before = substr(rest, 1, pos-1)
        after = substr(rest, pos+length(file))
        if (before ~ /(^|[[:space:](`<@])(\.\/)?$/ && after ~ /^([[:space:])`>#]|$)/)
            return 1
        rest = after
    }
    return 0
}

function section(file, name,    body) {
    body = sections[file, name]
    if (!body) fail(file ": section ## " name)
    return body
}

function optional(file, name) {
    if (!sections[file, name]) print "optional " file ": section ## " name
}

function operation(file, name) {
    if (!operations[file, name])
        fail(file ": operation **" name "** (a bullet starting with the name, outside ## Cloud sessions)")
}

function tracker(file, withRoadmap,    branching, merge) {
    if (!guide(file)) return
    operation(file, "Read an issue")
    operation(file, "List issues")
    operation(file, "Comment on an issue")
    operation(file, "List a parent's sub-issues")
    operation(file, "List a ticket's blockers")
    operation(file, "Count open blockers")
    operation(file, "Watch CI")
    operation(file, "Merge a PR")
    if (withRoadmap) {
        operation(file, "Create an issue")
        operation(file, "Make an issue a sub-issue of a parent")
        operation(file, "Blocking")
    }
    merge = operations[file, "Merge a PR"]
    if (gsub(/gh pr merge/, "", merge) > 1)
        fail(file ": **Merge a PR** keeps one form (auto-merge or direct), not both")
    branching = section(file, "Branching")
    if (branching !~ /\nBranch name/) fail(file ": ## Branching: a 'Branch name' paragraph")
    if (branching !~ /\nCommit subjects/) fail(file ": ## Branching: a 'Commit subjects' paragraph")
    optional(file, "Cloud sessions")
}

function verification(file) {
    if (!guide(file)) return
    section(file, "Local checks")
    section(file, "CI coverage")
    optional(file, "After a merge")
}

function labels(file) {
    if (!guide(file)) return
    if (!index(prose[file], "ready-for-agent")) fail(file ": role ready-for-agent")
    if (!index(prose[file], "ready-for-human")) fail(file ": role ready-for-human")
}

function group(file,    location, slice, closing) {
    if (!guide(file)) return
    location = section(file, "Roadmap file")
    section(file, "Parent issue")
    slice = section(file, "Slice issue") examples[file, "Slice issue"]
    closing = section(file, "Closing re-triage issue") examples[file, "Closing re-triage issue"]
    section(file, "Filing order")
    if (!index(closing, "Merge policy: stop at PR open"))
        fail(file ": ## Closing re-triage issue: phrase 'Merge policy: stop at PR open'")
    if (slice !~ /roadmap's group [^\n]* line "/)
        fail(file ": ## Slice issue: the criterion that quotes the roadmap line")
    if (match(location, /`[^`\n]+\.md`/))
        check_roadmap(substr(location, RSTART+1, RLENGTH-2))
    else
        fail(file ": a backticked roadmap path under ## Roadmap file")
}

function check_roadmap(file,    body) {
    if (!guide(file)) return
    body = section(file, "How the roadmap is worked")
    section(file, "Parked")
    if (!match(body, /\n\*\*Closing re-triage/))
        fail(file ": the **Closing re-triage** checklist")
    else {
        body = substr(body, RSTART + RLENGTH)
        sub(/\n(#+ |\*\*).*/, "", body)
        if (body !~ /\n *([-*+] +\[[ xX]\]|[0-9]+\.) +/)
            fail(file ": the **Closing re-triage** checklist items (checkboxes or a numbered list)")
    }
    if (!numbered[file])
        print "optional " file ": no numbered group (### <n>. <name>) left to batch"
}

function harness(file,    sites, keys, shots) {
    if (!guide(file)) return
    sites = section(file, "Install sites")
    keys = section(file, "Query keys")
    shots = section(file, "Screenshot run")
    section(file, "Lessons")
    site(file, sites, "Prototype folder")
    site(file, sites, "Root layout")
    site(file, sites, "API client")
    site(file, sites, "Router")
    if (sites !~ /[Qq]uery client/) fail(file ": ## Install sites: where the query client is")
    if (keys !~ /\n\|[^\n]*`/) fail(file ": ## Query keys: a route-pattern row")
    fact(file, shots, "Dev origin")
    fact(file, shots, "Playwright resolves from")
    fact(file, shots, "Sign-in")
    fact(file, shots, "Output folder")
}

function site(file, sites, name) {
    if (sites !~ ("\n[|] *" name " *[|][^\n]*`"))
        fail(file ": ## Install sites: a '" name "' row with a path")
}

function fact(file, shots, name) {
    if (shots !~ ("\n *[-*+] +" name ":"))
        fail(file ": ## Screenshot run: a '" name ":' bullet")
}
