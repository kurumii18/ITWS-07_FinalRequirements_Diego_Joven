// This file can be replaced during build by using the `fileReplacements` array.
// `ng build` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  appVersionCode: 29,
  appVersionName: '1.0.28',
  // Android phone and laptop must be connected to the same Wi-Fi network.
  apiBaseUrl: 'http://192.168.100.77:3000/api',
  updateManifestUrl: 'http://192.168.100.77:3000/api/app-update'
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/plugins/zone-error';  // Included with Angular CLI.
