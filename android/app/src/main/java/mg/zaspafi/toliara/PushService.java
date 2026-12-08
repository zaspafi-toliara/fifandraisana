package mg.zaspafi.toliara;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Receives the notifications sent by the Google Sheet (Apps Script → Firebase).
 * When the app is closed, Android shows them by itself; when it is open,
 * this class shows them.
 */
public class PushService extends FirebaseMessagingService {

    @Override
    public void onNewToken(String token) {
        // remembered here; the members' page sends it to the Sheet after login
        Push.saveToken(this, token);
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> data = msg.getData();
        String title = data.get("title");
        String body = data.get("body");
        if (msg.getNotification() != null) {
            if (msg.getNotification().getTitle() != null) title = msg.getNotification().getTitle();
            if (msg.getNotification().getBody() != null) body = msg.getNotification().getBody();
        }
        Push.show(this, title, body, data.get("url"));
    }
}
