# CampusFix Phase 5 Test Checklist

## Completed automated checks

- [x] Angular production build completed.
- [x] Android debug APK built successfully (v1.0.4 / version code 5).
- [x] API health endpoint returned success.
- [x] Student login succeeded.
- [x] Report create, read, update, and delete API flow succeeded.
- [x] Temporary API smoke-test report was deleted after verification.

## Manual Android checks

### Student flow

- [ ] Sign in using the student account.
- [ ] Create a report with title, category, and description.
- [ ] Take or choose a photo and verify its preview appears.
- [ ] Capture location and allow the Android permission prompt.
- [ ] Submit the report and confirm haptic feedback.
- [ ] Open the report and verify the photo and Maps button.
- [ ] Edit a pending report, then delete it after testing.

### Admin flow

- [ ] Sign in using the admin account.
- [ ] Open All Reports.
- [ ] Open a report and change its status.
- [ ] Confirm logout prompt appears and returns to the login screen.

### Offline-draft flow

- [ ] Begin a new report and tap **Save offline draft**.
- [ ] Open the folder icon in My Reports and resume the saved draft.
- [ ] Disable the network/server and attempt to submit a new report.
- [ ] Confirm the app saves it as an offline draft instead of losing it.
- [ ] Restore connectivity, resume the draft, and submit it.

### Update flow

- [ ] Confirm phone and laptop share the same Wi-Fi.
- [ ] Keep MySQL and the CampusFix API running on the laptop.
- [ ] Tap **Check for updates** on the login screen.
- [ ] Confirm the newer APK downloads and Android offers installation.

## Suggested submission evidence

Capture screenshots or a short video of:

1. Student login and dashboard.
2. New report with camera evidence and captured GPS location.
3. Report detail with evidence photo and Maps handoff.
4. Offline draft saved, listed, and resumed.
5. Admin status update and logout confirmation.
6. In-app update available and installed.
