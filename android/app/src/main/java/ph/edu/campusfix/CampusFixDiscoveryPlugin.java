package ph.edu.campusfix;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "CampusFixDiscovery")
public class CampusFixDiscoveryPlugin extends Plugin {
    private static final int DISCOVERY_PORT = 30303;
    private static final String DISCOVERY_MESSAGE = "CAMPUSFIX_DISCOVER_V1";

    @PluginMethod
    public void discover(PluginCall call) {
        int timeout = call.getInt("timeout", 1600);
        getBridge().execute(() -> {
            try (DatagramSocket socket = new DatagramSocket()) {
                socket.setBroadcast(true);
                socket.setSoTimeout(timeout);
                byte[] request = DISCOVERY_MESSAGE.getBytes(StandardCharsets.UTF_8);
                socket.send(new DatagramPacket(request, request.length, InetAddress.getByName("255.255.255.255"), DISCOVERY_PORT));

                byte[] buffer = new byte[1024];
                DatagramPacket response = new DatagramPacket(buffer, buffer.length);
                socket.receive(response);
                JSObject result = new JSObject(new String(response.getData(), 0, response.getLength(), StandardCharsets.UTF_8));
                if (!result.optBoolean("ok") || result.optString("serverUrl").isEmpty()) {
                    call.reject("CampusFix was not found on this Wi-Fi network.");
                    return;
                }
                call.resolve(result);
            } catch (Exception error) {
                call.reject("CampusFix was not found on this Wi-Fi network.", error);
            }
        });
    }
}
