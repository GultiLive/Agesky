# AgeSky: Age Calculator (Android app)

Exact age to the second, birthday countdowns, milestones and a sky that follows the time of day. Eight languages, works offline.

## Get the app

- **To try it:** open [Releases](https://github.com/GultiLive/Agesky/releases) on an Android phone and tap the newest `.apk`.
- **For the Play Store:** open [Build app](https://github.com/GultiLive/Agesky/actions/workflows/build.yml), choose the newest green run and download **PlayStore-aab**.

## Signing key

`signing/upload.jks.enc` is the locked upload key. The build unlocks it with the secret `KEYSTORE_PASSWORD` (Settings, Secrets and variables, Actions). Never write that password in a file here.

## Where things are

| Path | What it is |
| --- | --- |
| `app/src/main/assets/www` | The pages, exported from the AgeSky website with `tools/export.sh` |
| `native/` | Reminders, sharing and settings that only the app has |
| `app/src/main/java` | Android code: screen, notifications, widget, weather |
| `store/` | Play Store icon, cover and screenshots |

Weather: MET Norway, CC BY 4.0. Population: UN estimates via Worldometer. Fonts: SIL Open Font License.
