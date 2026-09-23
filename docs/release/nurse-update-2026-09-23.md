# Nurse update delivery — 2026-09-23

- GitHub consolidation branch pushed and verified at `29ab8b3dc54b8b0e6fe72e1849681c19829ce8e7`. No generated files were committed.
- Clean VM API release created at `/home/nurseapp/releases/29ab8b3dc54b8b0e6fe72e1849681c19829ce8e7`. Frozen dependency install, shared/API builds, 14 shared tests and 86 API tests passed.
- API service switched to that release. Existing `/etc/nursebridge/api.env` remained in place without reading its contents. Admin service and database were not changed.
- Rollback configuration saved at `/home/nurseapp/deploy-backups/20260923-29ab8b3/10-release.conf`; prior API release is `1af081edb2249fa1518db7bb5e8250b6966b8eb9`.
- First immediate post-restart health probe returned 502 during startup; subsequent probes returned 200. Service is active with zero automatic restarts.
- Xcode 27 Debug build for generic physical iOS succeeded. Artifact: `.device-build-20260923/Build/Products/Debug-iphoneos/NurseBridgesCare.app`; build log: `.device-build-20260923.log`.
- Signature verification passed. Bundle ID `com.nursebridges.care`, team `HKQJ75SQVF`, version `0.1.0`, build `5`.
- Device list reports the intended paired iPhone unavailable. Installation, installed-version checks, launch and end-to-end workflow verification are pending device reconnection. No app was uninstalled or data cleared.
- This Debug app requires Metro. No Metro listener was present on port 8081 at the end of build preparation.
- Build artifacts, build log, local service configuration staging file and pre-existing generated output remain outside the source commit.
