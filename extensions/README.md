# NEXUS Extensions & Skills

**Status: manifest format defined; loader is roadmap phase 7.**

An extension is a folder containing a `skill.json` manifest that
declares what it provides, what permissions it needs, and how it is
invoked. Permissions are deny-by-default: an extension only gets
what the user explicitly grants (see [SECURITY.md](../SECURITY.md)).

MCP (Model Context Protocol) servers are the planned integration
surface for external tools; the manifest reserves an `mcp` field for
that. See `example-skill/` for the shape.
