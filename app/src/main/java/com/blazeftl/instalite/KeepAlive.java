package com.blazeftl.instalite;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

public class KeepAlive extends Service {
  @Override public int onStartCommand(Intent i, int flags, int id) {
    getSystemService(NotificationManager.class).createNotificationChannel(
        new NotificationChannel("keep", "Keep page loaded", NotificationManager.IMPORTANCE_MIN));
    Notification n = new Notification.Builder(this, "keep")
        .setSmallIcon(android.R.drawable.ic_menu_view)
        .setContentTitle("InstaLite is kept loaded")
        .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Main.class), PendingIntent.FLAG_IMMUTABLE))
        .build();
    if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
    else startForeground(1, n);
    return START_NOT_STICKY;
  }

  @Override public void onTaskRemoved(Intent i) { stopSelf(); }

  @Override public IBinder onBind(Intent i) { return null; }
}
