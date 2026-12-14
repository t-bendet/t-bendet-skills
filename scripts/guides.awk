function fail(message) {
    print "MISSING  " message
    missing++
}

# Issue templates and unfilled markers count inside fences. Guide headings do not.
function guide(file, sections, examples,    path, status, n, line, heading, fence) {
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
            else examples[heading] = examples[heading] line "\n"
        } else if (match(line, /^ *(```+|~~~+)/)) {
            fence = substr(line, 1, RLENGTH)
            sub(/^ */, "", fence)
            sections[heading] = sections[heading] fence "\n"
        } else if (sub(/^## +/, "", line)) {
            heading = line
            sections[heading] = sections[heading] "\n"
        } else {
            sections[heading] = sections[heading] line "\n"
        }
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

function section(file, sections, name) {
    if (!(name in sections)) fail(file ": section ## " name)
    return sections[name]
}

function optional(file, sections, name) {
    if (!(name in sections)) print "optional " file ": section ## " name
}

function collect_operations(body, operations,    lines, n, i, line, op) {
    n = split(body, lines, "\n")
    for (i = 1; i <= n; i++) {
        line = lines[i]
        if (line !~ /^[[:space:]]/ || line ~ /^[[:space:]]*[-*+] +/) op = ""
        if (sub(/^[[:space:]]*[-*+] +\*\*/, "", line) && match(line, /\*\*/))
            op = substr(line, 1, RSTART-1)
        if (op) operations[op] = operations[op] lines[i] "\n"
    }
}

function operation(file, operations, name) {
    if (!(name in operations))
        fail(file ": operation **" name "** (a bullet starting with the name, outside ## Cloud sessions)")
}
