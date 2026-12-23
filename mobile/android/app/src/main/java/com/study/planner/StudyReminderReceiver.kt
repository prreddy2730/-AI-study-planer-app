package com.study.planner

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

class StudyReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val reminderId = intent.getStringExtra(EXTRA_REMINDER_ID) ?: "study-reminder"
        val title = intent.getStringExtra(EXTRA_TITLE) ?: "AI Study Planner"
        val body = intent.getStringExtra(EXTRA_BODY) ?: "Time for your focused study block!"
        showNotification(context, reminderId.hashCode(), title, body)
    }

    companion object {
        const val CHANNEL_ID = "study_planner_reminders"
        const val EXTRA_REMINDER_ID = "extra_reminder_id"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"

        fun showNotification(context: Context, notifId: Int, title: String, body: String): Boolean {
            return try {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    val channel = NotificationChannel(
                        CHANNEL_ID,
                        "Study Reminders & Exam Alerts",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Scheduled study sessions, exam countdowns, and custom study reminders"
                    }
                    nm.createNotificationChannel(channel)
                }

                val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
                val tapPendingIntent = launchIntent?.let {
                    PendingIntent.getActivity(context, notifId, it, flags)
                }

                val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(title.ifBlank { "AI Study Planner" })
                    .setContentText(body.ifBlank { "Time for your focused study block!" })
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .apply {
                        if (tapPendingIntent != null) setContentIntent(tapPendingIntent)
                    }
                    .build()

                nm.notify(notifId, notification)
                NotificationManagerCompat.from(context).areNotificationsEnabled()
            } catch (_: Exception) {
                false
            }
        }
    }
}
