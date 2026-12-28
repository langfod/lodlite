# lodlite for Vortex

A Vortex extension that runs `lodlite_cli.exe` on your load order after Vortex deploys it and keeps the result in a mod, `lodlite - Output (<profile>)`. Skyrim Special Edition (`skyrimse`).

## Install

- From a release: in Vortex open **Extensions** and drop `EasyLod-lodlite-Vortex-Extension-<version>.zip` on it, then restart Vortex.
- From source: `extensions\vortex_lodlite\install.ps1` builds the CLI, copies the extension and `lodlite_cli.exe` to `%APPDATA%\Vortex\plugins\lodlite`, then restart Vortex.
- Also install the SKSE runtime (`EasyLod-lodlite-SKSE`) as a normal mod. The extension warns once per session when `SKSE\Plugins\lodlite.dll` is not deployed.
- Disable other LOD generators' output mods (DynDOLOD, TexGen, xLODGen, ...).

## Use

- **Settings > Interface > Update distant LOD (lodlite) when applying changes**, or the same switch on the dashboard, turns the automatic update on (off by default: the first build of a large load order takes minutes and Vortex waits for it).
- **Mods page > Update LOD** runs an incremental update or a forced recheck for the active profile whenever you want.
- Switch the output mod off in the mods list to turn lodlite off for a profile.
- Settings also holds the path of `lodlite_cli.exe` (default: next to the extension) and the terrain vertex-color option.
- Log of the last build: `%APPDATA%\Vortex\lodlite\lodlite.log`.

## How it works

`lodlite_cli` reads a load order as an MO2 instance, and its path flags override every MO2-specific location, so the extension writes a small instance per profile into `%APPDATA%\Vortex\lodlite\<profile id>\` and points the CLI at Vortex's own folders:

| CLI input | From Vortex |
| --- | --- |
| `--mods` and `profile\modlist.txt` | the staging folder; enabled mods of the default type in Vortex's sorted order (mod rules), highest priority first |
| `profile\plugins.txt`, `loadorder.txt` | `%LOCALAPPDATA%\Skyrim Special Edition[ GOG\| EPIC\| MS]\plugins.txt` that Vortex maintains |
| `--game`, `--data` | the discovered game folder and its `Data` |
| `--skyrim-ini` | `Documents\My Games\<game folder>\Skyrim.ini` |
| `ModOrganizer.ini` `[customExecutables]` | the tools registered in Vortex (finds DynDOLOD's TexGen rule files) |
| `--out` | the output mod's staging folder |

Vortex deploys by hardlinks into `Data`, and the CLI also reads `Data`, so like FNIS Integration the extension switches the output mod off for the deployment (`will-deploy`), builds after it (`did-deploy`), then switches it on and deploys it alone. This keeps the previous LOD out of the inputs. The output gets "after" rules for the mods that deploy files below `Meshes\Terrain`, `Textures\Terrain` or `LODSettings`, so it wins those files (except for mods protected in `lodlite_rules.ini`, below). If Vortex stops in between, the mod is switched back on at the next start.

## Protecting mods' own LOD

By default the output wins every file it shares with other mods. A mod with LOD of its own that must stay (Paper Maps ships `meshes\terrain\tamriel\tamriel.32.0.0.btr` and its textures) goes into `SKSE\Plugins\lodlite_rules.ini`, next to `lodlite.ini` (the SKSE package ships one with `Paper Maps` in it):

```ini
[Protected]
Lodestar Paper Maps
```

One keyword per line, quotes optional, case ignored; `;` and `#` start a comment. A mod whose name, file name, id or folder contains a keyword gets a "before" rule on the output mod instead of an "after" rule, so all of its files win. The file is read from the deployed `Data\SKSE\Plugins` after each deployment; the first update after editing it applies the new rules. The rule is per mod, not per file. The output still builds its own copy of those tiles, which just are not deployed over the mod's.

## Build options

`SKSE\Plugins\lodlite_rules.ini` also takes an `[Options]` section with `key=value` lines (the SKSE package ships them with their defaults):

```ini
[Options]
terrain_vertex_colors=True
map_lod32=False
exclude_worlds=DLC2SolstheimWorld, WyrmstoothWorld
```

| Key | Default | CLI flag |
| --- | --- | --- |
| `terrain_vertex_colors` | `True` | `--terrain-vertex-colors 0` when false: no landscape vertex colors (LAND VCLR) baked into terrain LOD textures |
| `map_lod32` | `False` | `--map-lod32 1` when true: also build Object LOD 32 (`.32.bto`) for 3D world map mods (ACMOS, A Quality World Map); leave off for FWMF / paper maps |
| `exclude_worlds` | empty | `--exclude-worlds W1,W2`: worldspace editor IDs to skip, separated by `,` or `;` |

Booleans accept `0/false/no/off` as false and anything else as true; an empty value means the default. A key that is not in the file keeps its default, except `terrain_vertex_colors`, which then follows the Settings page. Same read time as the protected keywords: after each deployment.

## Limits

- File overrides set in Vortex are not seen by the CLI (it resolves conflicts by mod order).
- The first deployment with the update on waits for the build; **Skip** on the progress notification stops it, and the next update continues where it stopped.
- Plugins come from Vortex's `plugins.txt`: open the Plugins page once so Vortex has written it.

## Tests

`node --test test/*.test.js` (the pure parts: instance files, command line, progress, runner).
