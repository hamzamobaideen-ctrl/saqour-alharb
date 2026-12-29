# صقور الحرب — تطبيق أندرويد
A thin full-screen shell around the game in the `main` branch. A push to this branch builds the app, tries it on an
emulator and leaves the unsigned files on the `android-build` branch. They are signed outside GitHub: the key is never kept here.
For a new store release raise `versionCode` in `app/build.gradle`. Changes to the game itself reach installed apps through the website.
