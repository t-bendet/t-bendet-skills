BEGIN {
    root = ARGV[1] "/"
    entry = ARGV[2]
    defaults = "batch-tickets roadmap-batch prototype-harness"
    count = split(defaults, names, " ")
    for (i = 1; i <= count; i++) selected[names[i]] = (ARGC == 3)
    if (ARGC == 3) skills = defaults
    for (i = 3; i < ARGC; i++) {
        if (!(ARGV[i] in selected)) {
            print "unknown skill: " ARGV[i] > "/dev/stderr"
            exit 2
        }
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

function tracker(file, withRoadmap,    sections, heading, operations, branching, merge) {
    if (!guide(file, sections)) return
    for (heading in sections)
        if (heading != "Cloud sessions") collect_operations(sections[heading], operations)
    operation(file, operations, "Read an issue")
    operation(file, operations, "List issues")
    operation(file, operations, "Comment on an issue")
    operation(file, operations, "List a parent's sub-issues")
    operation(file, operations, "List a ticket's blockers")
    operation(file, operations, "Count open blockers")
    operation(file, operations, "Watch CI")
    operation(file, operations, "Merge a PR")
    if (withRoadmap) {
        operation(file, operations, "Create an issue")
        operation(file, operations, "Make an issue a sub-issue of a parent")
        operation(file, operations, "Blocking")
    }
    merge = operations["Merge a PR"]
    if (gsub(/gh pr merge/, "", merge) > 1)
        fail(file ": **Merge a PR** keeps one form (auto-merge or direct), not both")
    branching = section(file, sections, "Branching")
    if (branching !~ /\nBranch name/) fail(file ": ## Branching: a 'Branch name' paragraph")
    if (branching !~ /\nCommit subjects/) fail(file ": ## Branching: a 'Commit subjects' paragraph")
    optional(file, sections, "Cloud sessions")
}

function verification(file,    sections) {
    if (!guide(file, sections)) return
    section(file, sections, "Local checks")
    section(file, sections, "CI coverage")
    optional(file, sections, "After a merge")
}

function labels(file,    sections, heading, prose) {
    if (!guide(file, sections)) return
    for (heading in sections) prose = prose heading "\n" sections[heading]
    if (!index(prose, "ready-for-agent")) fail(file ": role ready-for-agent")
    if (!index(prose, "ready-for-human")) fail(file ": role ready-for-human")
}

function group(file,    sections, examples, location, slice, closing) {
    if (!guide(file, sections, examples)) return
    location = section(file, sections, "Roadmap file")
    section(file, sections, "Parent issue")
    slice = section(file, sections, "Slice issue") examples["Slice issue"]
    closing = section(file, sections, "Closing re-triage issue") examples["Closing re-triage issue"]
    section(file, sections, "Filing order")
    if (closing !~ /\n *([-*+] +)?Merge policy: stop at PR open(; +[^\n]+)?\n/)
        fail(file ": ## Closing re-triage issue: phrase 'Merge policy: stop at PR open'")
    if (slice !~ /\n *([-*+] +(\[[ xX]\] +)?|[0-9]+\. +)?The roadmap's group [^\n]+ line "[^"\n]+"/)
        fail(file ": ## Slice issue: the criterion that quotes the roadmap line")
    if (match(location, /`[^`\n]+\.md`/))
        check_roadmap(substr(location, RSTART+1, RLENGTH-2))
    else
        fail(file ": a backticked roadmap path under ## Roadmap file")
}

function starts_checklist(rest,    lines, n, i, line, paragraphEnded) {
    n = split(rest, lines, "\n")
    # Only the introductory paragraph can wrap. Stop at other Markdown blocks.
    for (i = 1; i <= n; i++) {
        line = lines[i]
        if (line == "") {
            paragraphEnded = 1
            continue
        }
        if (line ~ /^ *([-*+] +\[[ xX]\]|[0-9]+\.) +[^ ]/) return 1
        if (paragraphEnded || line ~ /^ *(#|\*\*|~~~|```|[-*+] +|[0-9]+\.|>|[|])/) return 0
    }
    return 0
}

function check_roadmap(file,    sections, body, heading) {
    if (!guide(file, sections)) return
    body = section(file, sections, "How the roadmap is worked")
    section(file, sections, "Parked")
    if (!match(body, /\n\*\*Closing re-triage[.:]?\*\*[^\n]*\n/))
        fail(file ": the **Closing re-triage** checklist")
    else if (!starts_checklist(substr(body, RSTART + RLENGTH)))
        fail(file ": the **Closing re-triage** checklist items (checkboxes or a numbered list)")

    for (heading in sections)
        if (sections[heading] ~ /(^|\n)### [0-9]+\. /) return
    print "optional " file ": no numbered group (### <n>. <name>) left to batch"
}

function harness(file,    sections, sites, keys, shots) {
    if (!guide(file, sections)) return
    sites = section(file, sections, "Install sites")
    keys = section(file, sections, "Query keys")
    shots = section(file, sections, "Screenshot run")
    section(file, sections, "Lessons")
    site(file, sites, "Prototype folder")
    site(file, sites, "Root layout")
    site(file, sites, "API client")
    site(file, sites, "Router")
    site(file, sites, "Query client")
    if (keys !~ /\n\| *`[^`\n]+`( +[^|\n]*)?\|/) fail(file ": ## Query keys: a route-pattern row")
    fact(file, shots, "Dev origin")
    fact(file, shots, "Playwright resolves from")
    fact(file, shots, "Sign-in")
    fact(file, shots, "Output folder")
}

function site(file, sites, name) {
    if (sites !~ ("\n[|] *" name " *[|][^\n]*`[^`\n]+`"))
        fail(file ": ## Install sites: a '" name "' row with a path")
}

function fact(file, shots, name) {
    if (shots !~ ("\n *[-*+] +" name ":"))
        fail(file ": ## Screenshot run: a '" name ":' bullet")
}
