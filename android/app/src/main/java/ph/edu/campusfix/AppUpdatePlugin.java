package ph.edu.campusfix;

import android.app.DownloadManager;
import android.content.Context;
import android.net.Uri;
import android.os.Environment;
import android.webkit.URLUtil;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !URLUtil.isNetworkUrl(url)) {
            call.reject("A valid update download URL is required.");
            return;
        }

        String filename = call.getString("filename", "CampusFix-update.apk").replaceAll("[^a-zA-Z0-9._-]", "_");
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
        request.setTitle("CampusFix update");
        request.setDescription("Downloading the latest CampusFix app");
        request.setMimeType("application/vnd.android.package-archive");
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);

        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("Android Download Manager is not available.");
            return;
        }
        long downloadId = manager.enqueue(request);
        JSObject result = new JSObject();
        result.put("downloadId", String.valueOf(downloadId));
        call.resolve(result);
    }
}
