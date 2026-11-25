package ph.edu.campusfix;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(CampusFixHttpPlugin.class);
        registerPlugin(CampusFixDiscoveryPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
