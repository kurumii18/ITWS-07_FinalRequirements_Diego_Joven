package ph.edu.campusfix;

import android.webkit.URLUtil;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;

@CapacitorPlugin(name = "CampusFixHttp")
public class CampusFixHttpPlugin extends Plugin {
    @PluginMethod
    public void request(PluginCall call) {
        String requestUrl = call.getString("url");
        if (requestUrl == null || !URLUtil.isNetworkUrl(requestUrl)) {
            call.reject("A valid server URL is required.");
            return;
        }

        String method = call.getString("method", "GET");
        String body = call.getString("body");
        JSObject headers = call.getObject("headers", new JSObject());
        int connectTimeout = call.getInt("connectTimeout", 3000);
        int readTimeout = call.getInt("readTimeout", 5000);

        getBridge().execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(requestUrl).openConnection();
                connection.setRequestMethod(method.toUpperCase());
                connection.setConnectTimeout(connectTimeout);
                connection.setReadTimeout(readTimeout);
                connection.setDoInput(true);
                Iterator<String> keys = headers.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    connection.setRequestProperty(key, headers.optString(key));
                }
                if (body != null && !body.isEmpty()) {
                    connection.setDoOutput(true);
                    try (OutputStream output = connection.getOutputStream()) {
                        output.write(body.getBytes(StandardCharsets.UTF_8));
                    }
                }

                int status = connection.getResponseCode();
                InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                JSObject response = new JSObject();
                response.put("status", status);
                response.put("body", stream == null ? "" : readBody(stream));
                call.resolve(response);
            } catch (Exception error) {
                call.reject("Could not reach the CampusFix server. Check the Wi-Fi connection and laptop address.", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @PluginMethod
    public void getImage(PluginCall call) {
        String imageUrl = call.getString("url");
        if (imageUrl == null || !URLUtil.isNetworkUrl(imageUrl)) {
            call.reject("A valid image URL is required.");
            return;
        }

        int connectTimeout = call.getInt("connectTimeout", 3000);
        int readTimeout = call.getInt("readTimeout", 8000);
        getBridge().execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(imageUrl).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(connectTimeout);
                connection.setReadTimeout(readTimeout);
                connection.setDoInput(true);

                int status = connection.getResponseCode();
                JSObject response = new JSObject();
                response.put("status", status);
                if (status >= 200 && status < 300) {
                    try (InputStream stream = connection.getInputStream()) {
                        response.put("base64", Base64.encodeToString(readBytes(stream), Base64.NO_WRAP));
                    }
                    String contentType = connection.getContentType();
                    response.put("mimeType", contentType == null ? "image/jpeg" : contentType.split(";", 2)[0]);
                }
                call.resolve(response);
            } catch (Exception error) {
                call.reject("Could not download this report photo.", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private String readBody(InputStream stream) throws Exception {
        StringBuilder result = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) result.append(line);
        }
        return result.toString();
    }

    private byte[] readBytes(InputStream stream) throws Exception {
        final int maximumImageBytes = 6 * 1024 * 1024;
        ByteArrayOutputStream result = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;
        while ((read = stream.read(buffer)) != -1) {
            if (result.size() + read > maximumImageBytes) throw new Exception("The report photo is too large to display.");
            result.write(buffer, 0, read);
        }
        return result.toByteArray();
    }
}
