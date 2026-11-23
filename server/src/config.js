import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 3000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:8100',
  jwtSecret: process.env.JWT_SECRET || 'change-this-before-deployment',
  databaseFile: process.env.SQLITE_DB_PATH || './data/campusfix.db',
  update: {
    versionCode: Number(process.env.APP_VERSION_CODE || 1),
    versionName: process.env.APP_VERSION_NAME || '1.0.0',
    apkUrl: process.env.APP_UPDATE_APK_URL || '',
  },
};
