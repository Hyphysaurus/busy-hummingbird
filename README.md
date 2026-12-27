# busy-hummingbird

A pixel hummingbird for Claude Code that acts out what Claude is doing, and a living valley where every animal has a job and every edit plants a flower.

![The valley over one day: animals act out Claude's work while the meadow fills with flowers](media/valley.gif)

## Install

At the prompt of a terminal session:

```
/plugin install busy-hummingbird --marketplace Hyphysaurus/busy-hummingbird
```

Answer `y` to add the marketplace, then pick a scope. From a shell:

```
claude plugin install busy-hummingbird --marketplace Hyphysaurus/busy-hummingbird
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `Hyphysaurus/busy-hummingbird`, then Add plugin.

## Commands

| Command | What it does |
| --- | --- |
| `/bird` | Shows or hides the small hummingbird above the prompt |
| `/valley` | Opens the valley beside the chat |
| `/valley dawn`, `day`, `dusk`, `night` | Fixes the light at that hour |
| `/valley auto` | Follows your clock again |
| `/valley close` | Closes it |

## Who does what

| Animal | Claude is |
| --- | --- |
| Achoque (the salamander of Lake Pátzcuaro) | reading or searching files |
| Gopher | writing or editing |
| Turtle | running a command |
| Monarchs | on the web |
| Frog | asking you something |
| Small hummingbirds | working with subagents, one bird each, up to five |
| The hummingbird | visiting whoever is busy |

The meadow starts dry. Each edit that works plants a flower, and the grass turns green as they add up. A finished answer brings a rainbow, or falling stars at night. An error brings rain. When nothing happens for a while, everyone goes to sleep.

## Good to know

- The valley draws in the terminal and in the desktop app. A terminal with 24-bit color looks best; 256 colors also work.
- It looks at which tools Claude uses and whether an edit worked, never at your files, your prompts or what a tool returns. Nothing leaves your computer.
- The flower count belongs to the session.

Made with Claude Code. MIT license.
