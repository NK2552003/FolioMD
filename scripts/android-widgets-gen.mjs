import fs from 'node:fs';
import path from 'node:path';

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

export const ANDROID_WIDGET_SPECS = [
  {
    id: 'quick_capture',
    className: 'QuickCaptureWidgetProvider',
    label: 'FolioMD · Quick Capture',
    description: 'Create notes, tasks, AI captures, or search your vault from home screen.',
    minWidth: '250dp',
    minHeight: '56dp',
    targetCols: 4,
    targetRows: 1,
  },
  {
    id: 'recent_notes',
    className: 'RecentNotesWidgetProvider',
    label: 'FolioMD · Recent Notes',
    description: 'Quick-open your 3 most recent or starred Markdown notes.',
    minWidth: '250dp',
    minHeight: '110dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'pomodoro',
    className: 'PomodoroWidgetProvider',
    label: 'FolioMD · Pomodoro Focus',
    description: 'Live focus timer status, daily study minutes, and one-tap Start Focus.',
    minWidth: '180dp',
    minHeight: '110dp',
    targetCols: 3,
    targetRows: 2,
  },
  {
    id: 'deadlines',
    className: 'DeadlinesWidgetProvider',
    label: 'FolioMD · Tasks & Deadlines',
    description: 'Live upcoming @due tasks, @remind alerts, and exam milestones.',
    minWidth: '250dp',
    minHeight: '110dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'flashcard',
    className: 'FlashcardWidgetProvider',
    label: 'FolioMD · Daily Flashcard',
    description: 'Spaced-repetition study prompt and mastery counter on home screen.',
    minWidth: '250dp',
    minHeight: '110dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'pedometer',
    className: 'PedometerWidgetProvider',
    label: 'FolioMD · Pedometer & Steps',
    description: 'Live daily step count, goal progress bar, distance, and active calories.',
    minWidth: '180dp',
    minHeight: '110dp',
    targetCols: 3,
    targetRows: 2,
  },
  {
    id: 'vault_stats',
    className: 'VaultStatsWidgetProvider',
    label: 'FolioMD · Vault Overview',
    description: 'Live counters for total notes, words, tags, and open tasks.',
    minWidth: '250dp',
    minHeight: '56dp',
    targetCols: 4,
    targetRows: 1,
  },
  {
    id: 'study_hub',
    className: 'StudyHubWidgetProvider',
    label: 'FolioMD · Study Launcher',
    description: 'Direct shortcuts to Notes, Databases, Knowledge Graph, and Study Suite.',
    minWidth: '250dp',
    minHeight: '56dp',
    targetCols: 4,
    targetRows: 1,
  },
  {
    id: 'pinned_note',
    className: 'PinnedNoteWidgetProvider',
    label: 'FolioMD · Pinned Note Card',
    description: 'Keep your pinned or starred note title and live excerpt on home screen.',
    minWidth: '250dp',
    minHeight: '110dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'gpa',
    className: 'GpaWidgetProvider',
    label: 'FolioMD · GPA Tracker',
    description: 'Displays projected term GPA, course count, and total credits.',
    minWidth: '110dp',
    minHeight: '110dp',
    targetCols: 2,
    targetRows: 2,
  },
];

export function buildWidgetManifestReceivers() {
  const widgetReceivers = ANDROID_WIDGET_SPECS.map(
    (w) => `        <receiver
            android:name=".${w.className}"
            android:label="@string/widget_${w.id}_label"
            android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_${w.id}_info" />
        </receiver>`
  ).join('\n\n');

  const notifReceiver = `        <receiver
            android:name=".FolioMDNotificationReceiver"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>`;

  return `${notifReceiver}\n\n${widgetReceivers}`;
}

export function generateAndroidWidgetsAndNotifications({ resDir, javaPkgDir, appId, appName }) {
  // 1. Drawables for crisp Material/Ink & Paper dark-surface home widgets
  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_bg_dark.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#13161B" />
    <stroke android:width="1dp" android:color="#2C3340" />
    <corners android:radius="20dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_pill_accent.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1D4ED8" />
    <corners android:radius="12dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_pill_surface.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1E2430" />
    <stroke android:width="1dp" android:color="#333B48" />
    <corners android:radius="12dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_row_bg.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1A1F27" />
    <corners android:radius="10dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_progress_drawable.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@android:id/background">
        <shape android:shape="rectangle">
            <solid android:color="#232832" />
            <corners android:radius="6dp" />
        </shape>
    </item>
    <item android:id="@android:id/progress">
        <clip>
            <shape android:shape="rectangle">
                <solid android:color="#3B82F6" />
                <corners android:radius="6dp" />
            </shape>
        </clip>
    </item>
</layer-list>
`
  );

  // 2. Widget Strings resource file (avoids clobbering Capacitor's strings.xml)
  const stringEntries = ANDROID_WIDGET_SPECS.map(
    (w) =>
      `    <string name="widget_${w.id}_label">${w.label.replace(/&/g, '&amp;')}</string>\n` +
      `    <string name="widget_${w.id}_desc">${w.description.replace(/&/g, '&amp;')}</string>`
  ).join('\n');

  writeFileEnsureDir(
    path.join(resDir, 'values', 'widget_strings.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="creator_handle">nk2552003</string>
${stringEntries}
</resources>
`
  );

  // 3. AppWidgetProviderInfo XML for all 10 widgets
  for (const w of ANDROID_WIDGET_SPECS) {
    writeFileEnsureDir(
      path.join(resDir, 'xml', `widget_${w.id}_info.xml`),
      `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="${w.minWidth}"
    android:minHeight="${w.minHeight}"
    android:targetCellWidth="${w.targetCols}"
    android:targetCellHeight="${w.targetRows}"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_${w.id}"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_${w.id}_desc" />
`
    );
  }

  // 4. 10 RemoteViews-safe XML layouts
  // Widget 1: Quick Capture (4x1)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_quick_capture.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:gravity="center_vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="8dp">
        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="${appName} · Quick Capture"
            android:textColor="#F8FAFC"
            android:textSize="12sp"
            android:textStyle="bold"
            android:singleLine="true" />
        <TextView
            android:id="@+id/qc_stats"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Offline Vault"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:singleLine="true" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal">
        <TextView
            android:id="@+id/btn_qc_note"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_accent"
            android:gravity="center"
            android:text="+ Note"
            android:textColor="#FFFFFF"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_qc_task"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="+ Task"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_qc_ai"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="AI Chat"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_qc_search"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="Search"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 2: Recent Notes (4x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_recent_notes.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="8dp">
        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Recent Notes"
            android:textColor="#F8FAFC"
            android:textSize="13sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_rn_new"
            android:layout_width="wrap_content"
            android:layout_height="26dp"
            android:paddingStart="10dp"
            android:paddingEnd="10dp"
            android:background="@drawable/widget_pill_accent"
            android:gravity="center"
            android:text="+ New"
            android:textColor="#FFFFFF"
            android:textSize="10sp"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_1"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp"
        android:layout_marginBottom="5dp">
        <TextView
            android:id="@+id/rn_title_1"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Welcome to FolioMD"
            android:textColor="#F1F5F9"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/rn_meta_1"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:layout_marginStart="6dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_2"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp"
        android:layout_marginBottom="5dp">
        <TextView
            android:id="@+id/rn_title_2"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="01 — Quick Setup &amp; Permissions"
            android:textColor="#E2E8F0"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/rn_meta_2"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:layout_marginStart="6dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_3"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp">
        <TextView
            android:id="@+id/rn_title_3"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="02 — Markdown, Math &amp; Diagrams"
            android:textColor="#E2E8F0"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/rn_meta_3"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:layout_marginStart="6dp" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 3: Pomodoro Focus (3x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pomodoro.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:gravity="center_vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">
        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Pomodoro Focus"
            android:textColor="#94A3B8"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/pomo_status"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Ready"
            android:textColor="#60A5FA"
            android:textSize="10sp"
            android:textStyle="bold" />
    </LinearLayout>

    <TextView
        android:id="@+id/pomo_timer"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="25:00"
        android:textColor="#F8FAFC"
        android:textSize="30sp"
        android:textStyle="bold"
        android:fontFamily="monospace"
        android:layout_marginTop="4dp" />

    <TextView
        android:id="@+id/pomo_summary"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="0 min today · 0 sessions"
        android:textColor="#94A3B8"
        android:textSize="11sp"
        android:layout_marginBottom="8dp" />

    <TextView
        android:id="@+id/btn_pomo_start"
        android:layout_width="match_parent"
        android:layout_height="32dp"
        android:background="@drawable/widget_pill_accent"
        android:gravity="center"
        android:text="Start 25m Focus"
        android:textColor="#FFFFFF"
        android:textSize="11sp"
        android:textStyle="bold" />
</LinearLayout>
`
  );

  // Widget 4: Tasks & Deadlines (4x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_deadlines.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="8dp">
        <TextView
            android:id="@+id/dl_header"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Tasks &amp; Deadlines"
            android:textColor="#F8FAFC"
            android:textSize="13sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_dl_add"
            android:layout_width="wrap_content"
            android:layout_height="26dp"
            android:paddingStart="10dp"
            android:paddingEnd="10dp"
            android:background="@drawable/widget_pill_accent"
            android:gravity="center"
            android:text="+ Add"
            android:textColor="#FFFFFF"
            android:textSize="10sp"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_1"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp"
        android:layout_marginBottom="5dp">
        <TextView
            android:id="@+id/dl_title_1"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="No upcoming deadlines yet"
            android:textColor="#E2E8F0"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/dl_due_1"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#60A5FA"
            android:textSize="10sp"
            android:textStyle="bold"
            android:layout_marginStart="6dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_2"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp"
        android:layout_marginBottom="5dp">
        <TextView
            android:id="@+id/dl_title_2"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:textColor="#E2E8F0"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/dl_due_2"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:layout_marginStart="6dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_3"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@drawable/widget_row_bg"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:padding="8dp">
        <TextView
            android:id="@+id/dl_title_3"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:textColor="#E2E8F0"
            android:textSize="12sp"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/dl_due_3"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="#94A3B8"
            android:textSize="10sp"
            android:layout_marginStart="6dp" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 5: Daily Flashcard (4x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_flashcard.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="6dp">
        <TextView
            android:id="@+id/fc_deck"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Daily Flashcard"
            android:textColor="#60A5FA"
            android:textSize="11sp"
            android:textStyle="bold"
            android:singleLine="true" />
        <TextView
            android:id="@+id/fc_progress"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0/0 mastered"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>

    <TextView
        android:id="@+id/fc_question"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_row_bg"
        android:padding="10dp"
        android:text="Write Term :: Definition in any note or add flashcards in Study → Flashcards."
        android:textColor="#F1F5F9"
        android:textSize="12sp"
        android:maxLines="3"
        android:ellipsize="end"
        android:gravity="center_vertical" />

    <TextView
        android:id="@+id/btn_fc_study"
        android:layout_width="match_parent"
        android:layout_height="30dp"
        android:layout_marginTop="8dp"
        android:background="@drawable/widget_pill_accent"
        android:gravity="center"
        android:text="Review Flashcards"
        android:textColor="#FFFFFF"
        android:textSize="11sp"
        android:textStyle="bold" />
</LinearLayout>
`
  );

  // Widget 6: Pedometer & Steps (3x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pedometer.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:gravity="center_vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">
        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Pedometer"
            android:textColor="#94A3B8"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/ped_pct"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0%"
            android:textColor="#4ADE80"
            android:textSize="11sp"
            android:textStyle="bold"
            android:fontFamily="monospace" />
    </LinearLayout>

    <TextView
        android:id="@+id/ped_steps"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="0"
        android:textColor="#F8FAFC"
        android:textSize="28sp"
        android:textStyle="bold"
        android:fontFamily="monospace"
        android:layout_marginTop="4dp" />

    <TextView
        android:id="@+id/ped_goal"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="of 8,000 steps goal"
        android:textColor="#94A3B8"
        android:textSize="11sp" />

    <ProgressBar
        android:id="@+id/ped_bar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="8dp"
        android:layout_marginTop="8dp"
        android:layout_marginBottom="6dp"
        android:max="100"
        android:progress="0"
        android:progressDrawable="@drawable/widget_progress_drawable" />

    <TextView
        android:id="@+id/ped_meta"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="0.00 km · 0 kcal"
        android:textColor="#CBD5E1"
        android:textSize="11sp" />
</LinearLayout>
`
  );

  // Widget 7: Vault Stats Overview (4x1)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_vault_stats.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:padding="10dp">

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_notes"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#F8FAFC"
            android:textSize="18sp"
            android:textStyle="bold"
            android:fontFamily="monospace" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Notes"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_words"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#60A5FA"
            android:textSize="18sp"
            android:textStyle="bold"
            android:fontFamily="monospace" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Words"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_tags"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#4ADE80"
            android:textSize="18sp"
            android:textStyle="bold"
            android:fontFamily="monospace" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Tags"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_tasks"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#FBBF24"
            android:textSize="18sp"
            android:textStyle="bold"
            android:fontFamily="monospace" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Tasks"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 8: Study Hub Launcher (4x1)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_study_hub.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:gravity="center_vertical"
    android:padding="12dp">

    <TextView
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="${appName} · Workspace Shortcuts"
        android:textColor="#94A3B8"
        android:textSize="11sp"
        android:textStyle="bold"
        android:layout_marginBottom="8dp" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal">
        <TextView
            android:id="@+id/btn_sh_notes"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_accent"
            android:gravity="center"
            android:text="Notes"
            android:textColor="#FFFFFF"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_sh_db"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="Tables"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_sh_graph"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:layout_marginEnd="6dp"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="Graph"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/btn_sh_study"
            android:layout_width="0dp"
            android:layout_height="34dp"
            android:layout_weight="1"
            android:background="@drawable/widget_pill_surface"
            android:gravity="center"
            android:text="Study"
            android:textColor="#E2E8F0"
            android:textSize="11sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 9: Pinned Note Card (4x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pinned_note.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="4dp">
        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="PINNED NOTE"
            android:textColor="#60A5FA"
            android:textSize="10sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/pn_updated"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Open →"
            android:textColor="#94A3B8"
            android:textSize="10sp" />
    </LinearLayout>

    <TextView
        android:id="@+id/pn_title"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="Welcome to FolioMD"
        android:textColor="#F8FAFC"
        android:textSize="14sp"
        android:textStyle="bold"
        android:singleLine="true"
        android:ellipsize="end"
        android:layout_marginBottom="4dp" />

    <TextView
        android:id="@+id/pn_excerpt"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:text="Pin or star any note in FolioMD to keep its live summary right on your home screen."
        android:textColor="#CBD5E1"
        android:textSize="12sp"
        android:maxLines="4"
        android:ellipsize="end" />
</LinearLayout>
`
  );

  // Widget 10: GPA Tracker (2x2)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_gpa.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="12dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="TERM GPA"
        android:textColor="#94A3B8"
        android:textSize="10sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/gpa_value"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="0.00"
        android:textColor="#60A5FA"
        android:textSize="32sp"
        android:textStyle="bold"
        android:fontFamily="monospace"
        android:layout_marginTop="4dp" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="out of 4.00"
        android:textColor="#64748B"
        android:textSize="10sp" />

    <TextView
        android:id="@+id/gpa_meta"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="0 courses · 0 cr"
        android:textColor="#CBD5E1"
        android:textSize="11sp"
        android:layout_marginTop="6dp" />
</LinearLayout>
`
  );

  // 5. FolioMDWidgetStore.java — unified state store, deep-link builder, and renderer for all 10 widgets
  const widgetStoreJava = `package ${appId};

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import com.getcapacitor.JSObject;
import java.text.NumberFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public final class FolioMDWidgetStore {

    private static final String PREFS = "foliomd_widget_state";
    private static final String KEY_JSON = "snapshot_json";

    private static final Map<String, Class<? extends AppWidgetProvider>> PROVIDERS = new LinkedHashMap<>();

    static {
        PROVIDERS.put("quick_capture", QuickCaptureWidgetProvider.class);
        PROVIDERS.put("recent_notes", RecentNotesWidgetProvider.class);
        PROVIDERS.put("pomodoro", PomodoroWidgetProvider.class);
        PROVIDERS.put("deadlines", DeadlinesWidgetProvider.class);
        PROVIDERS.put("flashcard", FlashcardWidgetProvider.class);
        PROVIDERS.put("pedometer", PedometerWidgetProvider.class);
        PROVIDERS.put("vault_stats", VaultStatsWidgetProvider.class);
        PROVIDERS.put("study_hub", StudyHubWidgetProvider.class);
        PROVIDERS.put("pinned_note", PinnedNoteWidgetProvider.class);
        PROVIDERS.put("gpa", GpaWidgetProvider.class);
    }

    private FolioMDWidgetStore() {}

    public static void saveState(Context ctx, String stateJson) {
        if (stateJson == null) return;
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_JSON, stateJson).apply();
        updateAllWidgets(ctx);
    }

    public static JSONObject loadState(Context ctx) {
        String raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_JSON, "{}");
        try {
            return new JSONObject(raw != null ? raw : "{}");
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }

    public static void updateAllWidgets(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (Map.Entry<String, Class<? extends AppWidgetProvider>> entry : PROVIDERS.entrySet()) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, entry.getValue()));
            if (ids != null && ids.length > 0) {
                updateWidget(ctx, mgr, ids, entry.getKey());
            }
        }
    }

    public static boolean pinWidget(Context ctx, String widgetId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
        Class<? extends AppWidgetProvider> cls = PROVIDERS.get(widgetId);
        if (cls == null) return false;
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (!mgr.isRequestPinAppWidgetSupported()) return false;
        return mgr.requestPinAppWidget(new ComponentName(ctx, cls), null, null);
    }

    public static JSObject getWidgetSupport(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        boolean canPin = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && mgr.isRequestPinAppWidgetSupported();
        JSObject installed = new JSObject();
        for (Map.Entry<String, Class<? extends AppWidgetProvider>> entry : PROVIDERS.entrySet()) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, entry.getValue()));
            installed.put(entry.getKey(), ids != null ? ids.length : 0);
        }
        JSObject ret = new JSObject();
        ret.put("canPin", canPin);
        ret.put("installed", installed);
        return ret;
    }

    public static PendingIntent buildDeepLinkIntent(Context ctx, String deepLink, int requestCode) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse("foliomd://" + deepLink));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(ctx, requestCode, intent, flags);
    }

    private static String fmtInt(int value) {
        return NumberFormat.getIntegerInstance(Locale.US).format(value);
    }

    public static void updateWidget(Context ctx, AppWidgetManager mgr, int[] appWidgetIds, String widgetId) {
        JSONObject state = loadState(ctx);
        for (int id : appWidgetIds) {
            RemoteViews views = buildRemoteViews(ctx, widgetId, state, id);
            if (views != null) {
                mgr.updateAppWidget(id, views);
            }
        }
    }

    private static RemoteViews buildRemoteViews(Context ctx, String widgetId, JSONObject s, int appWidgetId) {
        int baseReq = Math.abs(widgetId.hashCode() % 10000) + (appWidgetId % 97);

        if ("quick_capture".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_quick_capture);
            int notes = s.optInt("totalNotes", 0);
            int words = s.optInt("totalWords", 0);
            rv.setTextViewText(R.id.qc_stats, notes > 0 ? notes + " notes · " + fmtInt(words) + "w" : "Offline Vault");
            rv.setOnClickPendingIntent(R.id.btn_qc_note, buildDeepLinkIntent(ctx, "new-note", baseReq + 1));
            rv.setOnClickPendingIntent(R.id.btn_qc_task, buildDeepLinkIntent(ctx, "new-task", baseReq + 2));
            rv.setOnClickPendingIntent(R.id.btn_qc_ai, buildDeepLinkIntent(ctx, "ai-capture", baseReq + 3));
            rv.setOnClickPendingIntent(R.id.btn_qc_search, buildDeepLinkIntent(ctx, "search", baseReq + 4));
            return rv;
        }

        if ("recent_notes".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_recent_notes);
            rv.setOnClickPendingIntent(R.id.btn_rn_new, buildDeepLinkIntent(ctx, "new-note", baseReq + 1));
            JSONArray notes = s.optJSONArray("recentNotes");
            int[] rowIds = new int[] { R.id.rn_row_1, R.id.rn_row_2, R.id.rn_row_3 };
            int[] titleIds = new int[] { R.id.rn_title_1, R.id.rn_title_2, R.id.rn_title_3 };
            int[] metaIds = new int[] { R.id.rn_meta_1, R.id.rn_meta_2, R.id.rn_meta_3 };
            for (int i = 0; i < 3; i++) {
                JSONObject item = notes != null && i < notes.length() ? notes.optJSONObject(i) : null;
                if (item != null) {
                    rv.setViewVisibility(rowIds[i], View.VISIBLE);
                    rv.setTextViewText(titleIds[i], item.optString("title", "Untitled"));
                    rv.setTextViewText(metaIds[i], item.optString("meta", ""));
                    String noteId = item.optString("id", "");
                    rv.setOnClickPendingIntent(
                        rowIds[i],
                        buildDeepLinkIntent(ctx, noteId.isEmpty() ? "editor" : "open-note/" + Uri.encode(noteId), baseReq + 10 + i)
                    );
                } else if (i == 0) {
                    rv.setViewVisibility(rowIds[i], View.VISIBLE);
                    rv.setTextViewText(titleIds[i], "Open FolioMD to sync notes");
                    rv.setTextViewText(metaIds[i], "");
                    rv.setOnClickPendingIntent(rowIds[i], buildDeepLinkIntent(ctx, "editor", baseReq + 10));
                } else {
                    rv.setViewVisibility(rowIds[i], View.GONE);
                }
            }
            return rv;
        }

        if ("pomodoro".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_pomodoro);
            JSONObject pomo = s.optJSONObject("pomodoro");
            String status = pomo != null ? pomo.optString("status", "Ready") : "Ready";
            String timeText = pomo != null ? pomo.optString("timeText", "25:00") : "25:00";
            int todayMin = pomo != null ? pomo.optInt("todayMinutes", 0) : 0;
            int totalSessions = pomo != null ? pomo.optInt("totalSessions", 0) : 0;
            rv.setTextViewText(R.id.pomo_status, status);
            rv.setTextViewText(R.id.pomo_timer, timeText);
            rv.setTextViewText(R.id.pomo_summary, todayMin + " min today · " + totalSessions + " sessions");
            rv.setOnClickPendingIntent(R.id.widget_root, buildDeepLinkIntent(ctx, "pomodoro", baseReq + 1));
            rv.setOnClickPendingIntent(R.id.btn_pomo_start, buildDeepLinkIntent(ctx, "pomodoro-start", baseReq + 2));
            return rv;
        }

        if ("deadlines".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_deadlines);
            int openTasks = s.optInt("openTasks", 0);
            rv.setTextViewText(R.id.dl_header, openTasks > 0 ? "Tasks & Deadlines (" + openTasks + ")" : "Tasks & Deadlines");
            rv.setOnClickPendingIntent(R.id.btn_dl_add, buildDeepLinkIntent(ctx, "new-task", baseReq + 1));
            JSONArray items = s.optJSONArray("upcomingDeadlines");
            int[] rowIds = new int[] { R.id.dl_row_1, R.id.dl_row_2, R.id.dl_row_3 };
            int[] titleIds = new int[] { R.id.dl_title_1, R.id.dl_title_2, R.id.dl_title_3 };
            int[] dueIds = new int[] { R.id.dl_due_1, R.id.dl_due_2, R.id.dl_due_3 };
            for (int i = 0; i < 3; i++) {
                JSONObject item = items != null && i < items.length() ? items.optJSONObject(i) : null;
                if (item != null) {
                    rv.setViewVisibility(rowIds[i], View.VISIBLE);
                    rv.setTextViewText(titleIds[i], item.optString("title", "Task"));
                    rv.setTextViewText(dueIds[i], item.optString("dueLabel", ""));
                    rv.setOnClickPendingIntent(rowIds[i], buildDeepLinkIntent(ctx, "timeline", baseReq + 20 + i));
                } else if (i == 0) {
                    rv.setViewVisibility(rowIds[i], View.VISIBLE);
                    rv.setTextViewText(titleIds[i], "All caught up — add @due() or a deadline");
                    rv.setTextViewText(dueIds[i], "");
                    rv.setOnClickPendingIntent(rowIds[i], buildDeepLinkIntent(ctx, "timeline", baseReq + 20));
                } else {
                    rv.setViewVisibility(rowIds[i], View.GONE);
                }
            }
            return rv;
        }

        if ("flashcard".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_flashcard);
            JSONObject fc = s.optJSONObject("flashcard");
            String deck = fc != null ? fc.optString("deck", "Daily Flashcard") : "Daily Flashcard";
            String front = fc != null ? fc.optString("front", "") : "";
            int total = fc != null ? fc.optInt("totalCards", 0) : 0;
            int mastered = fc != null ? fc.optInt("masteredCards", 0) : 0;
            rv.setTextViewText(R.id.fc_deck, deck.isEmpty() ? "Daily Flashcard" : "Flashcard · " + deck);
            rv.setTextViewText(R.id.fc_progress, mastered + "/" + total + " mastered");
            rv.setTextViewText(
                R.id.fc_question,
                front.isEmpty() ? "Add cards with Term :: Definition in any note or tap below." : front
            );
            rv.setOnClickPendingIntent(R.id.widget_root, buildDeepLinkIntent(ctx, "flashcards", baseReq + 1));
            rv.setOnClickPendingIntent(R.id.btn_fc_study, buildDeepLinkIntent(ctx, "flashcards", baseReq + 2));
            return rv;
        }

        if ("pedometer".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_pedometer);
            JSONObject ped = s.optJSONObject("pedometer");
            int steps = ped != null ? ped.optInt("steps", 0) : 0;
            int goal = ped != null ? ped.optInt("goal", 8000) : 8000;
            int pct = ped != null ? ped.optInt("percent", 0) : 0;
            String dist = ped != null ? ped.optString("distanceKm", "0.00") : "0.00";
            int kcal = ped != null ? ped.optInt("calories", 0) : 0;
            rv.setTextViewText(R.id.ped_steps, fmtInt(steps));
            rv.setTextViewText(R.id.ped_goal, "of " + fmtInt(goal) + " steps goal");
            rv.setTextViewText(R.id.ped_pct, pct + "%");
            rv.setProgressBar(R.id.ped_bar, 100, Math.min(100, Math.max(0, pct)), false);
            rv.setTextViewText(R.id.ped_meta, dist + " km · " + kcal + " kcal");
            rv.setOnClickPendingIntent(R.id.widget_root, buildDeepLinkIntent(ctx, "pedometer", baseReq + 1));
            return rv;
        }

        if ("vault_stats".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_vault_stats);
            rv.setTextViewText(R.id.vs_notes, fmtInt(s.optInt("totalNotes", 0)));
            rv.setTextViewText(R.id.vs_words, fmtInt(s.optInt("totalWords", 0)));
            rv.setTextViewText(R.id.vs_tags, fmtInt(s.optInt("totalTags", 0)));
            rv.setTextViewText(R.id.vs_tasks, fmtInt(s.optInt("openTasks", 0)));
            rv.setOnClickPendingIntent(R.id.widget_root, buildDeepLinkIntent(ctx, "explorer", baseReq + 1));
            return rv;
        }

        if ("study_hub".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_study_hub);
            rv.setOnClickPendingIntent(R.id.btn_sh_notes, buildDeepLinkIntent(ctx, "editor", baseReq + 1));
            rv.setOnClickPendingIntent(R.id.btn_sh_db, buildDeepLinkIntent(ctx, "databases", baseReq + 2));
            rv.setOnClickPendingIntent(R.id.btn_sh_graph, buildDeepLinkIntent(ctx, "graph", baseReq + 3));
            rv.setOnClickPendingIntent(R.id.btn_sh_study, buildDeepLinkIntent(ctx, "study", baseReq + 4));
            return rv;
        }

        if ("pinned_note".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_pinned_note);
            JSONObject pn = s.optJSONObject("pinnedNote");
            String noteId = pn != null ? pn.optString("id", "") : "";
            String title = pn != null ? pn.optString("title", "Welcome to FolioMD") : "Welcome to FolioMD";
            String excerpt = pn != null
                ? pn.optString("excerpt", "Pin or star any note to see its live excerpt here.")
                : "Pin or star any note to see its live excerpt here.";
            rv.setTextViewText(R.id.pn_title, title);
            rv.setTextViewText(R.id.pn_excerpt, excerpt);
            rv.setOnClickPendingIntent(
                R.id.widget_root,
                buildDeepLinkIntent(ctx, noteId.isEmpty() ? "editor" : "open-note/" + Uri.encode(noteId), baseReq + 1)
            );
            return rv;
        }

        if ("gpa".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_gpa);
            JSONObject gpa = s.optJSONObject("gpa");
            String val = gpa != null ? gpa.optString("value", "0.00") : "0.00";
            int courseCount = gpa != null ? gpa.optInt("courseCount", 0) : 0;
            int credits = gpa != null ? gpa.optInt("credits", 0) : 0;
            rv.setTextViewText(R.id.gpa_value, val);
            rv.setTextViewText(R.id.gpa_meta, courseCount + " courses · " + credits + " cr");
            rv.setOnClickPendingIntent(R.id.widget_root, buildDeepLinkIntent(ctx, "gpa", baseReq + 1));
            return rv;
        }

        return null;
    }
}
`;
  writeFileEnsureDir(path.join(javaPkgDir, 'FolioMDWidgetStore.java'), widgetStoreJava);

  // 6. Generate the 10 lean AppWidgetProvider subclasses
  for (const w of ANDROID_WIDGET_SPECS) {
    const providerJava = `package ${appId};

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

public class ${w.className} extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        FolioMDWidgetStore.updateWidget(context, appWidgetManager, appWidgetIds, "${w.id}");
    }
}
`;
    writeFileEnsureDir(path.join(javaPkgDir, `${w.className}.java`), providerJava);
  }

  // 7. FolioMDNotificationReceiver.java — 3 Android channels + AlarmManager background scheduling + Boot restore
  const notifReceiverJava = `package ${appId};

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public class FolioMDNotificationReceiver extends BroadcastReceiver {

    public static final String ACTION_FIRE = "${appId}.ACTION_FIRE_NOTIFICATION";
    public static final String CHANNEL_REMINDERS = "foliomd_reminders";
    public static final String CHANNEL_POMODORO = "foliomd_pomodoro";
    public static final String CHANNEL_STUDY = "foliomd_study";

    private static final String PREFS = "foliomd_scheduled_alarms";
    private static final String KEY_ITEMS = "items_json";

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel reminders = new NotificationChannel(
            CHANNEL_REMINDERS,
            "Note Reminders & Deadlines",
            NotificationManager.IMPORTANCE_HIGH
        );
        reminders.setDescription("Scheduled @remind() alerts and study deadline reminders");
        nm.createNotificationChannel(reminders);

        NotificationChannel pomodoro = new NotificationChannel(
            CHANNEL_POMODORO,
            "Pomodoro Focus Alerts",
            NotificationManager.IMPORTANCE_HIGH
        );
        pomodoro.setDescription("Focus session and break timer completion alerts");
        nm.createNotificationChannel(pomodoro);

        NotificationChannel study = new NotificationChannel(
            CHANNEL_STUDY,
            "Study Goals & Activity",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        study.setDescription("Daily step goals, flashcard reminders, and vault alerts");
        nm.createNotificationChannel(study);
    }

    public static String resolveChannelId(String channelKey) {
        if ("pomodoro".equalsIgnoreCase(channelKey)) return CHANNEL_POMODORO;
        if ("study".equalsIgnoreCase(channelKey)) return CHANNEL_STUDY;
        return CHANNEL_REMINDERS;
    }

    public static boolean postNotification(Context ctx, String title, String body, String channelKey, String deepLink, int notifId) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                return false;
            }
        }
        ensureChannels(ctx);
        String channelId = resolveChannelId(channelKey);
        String safeLink = (deepLink != null && !deepLink.trim().isEmpty()) ? deepLink.trim() : "editor";
        PendingIntent tapIntent = FolioMDWidgetStore.buildDeepLinkIntent(ctx, safeLink, notifId);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, channelId)
            .setSmallIcon(R.drawable.ic_stat_foliomd)
            .setContentTitle(title != null && !title.isEmpty() ? title : "${appName}")
            .setContentText(body != null ? body : "")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
            .setPriority(CHANNEL_STUDY.equals(channelId) ? NotificationCompat.PRIORITY_DEFAULT : NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(tapIntent)
            .setAutoCancel(true);

        NotificationManagerCompat.from(ctx).notify(notifId, builder.build());
        return true;
    }

    public static boolean scheduleAlarm(
        Context ctx,
        String id,
        String title,
        String body,
        long triggerAtMs,
        String channelKey,
        String deepLink
    ) {
        if (triggerAtMs <= System.currentTimeMillis() + 1000L) return false;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;

        int reqCode = Math.abs((id != null ? id : title).hashCode());
        Intent intent = new Intent(ctx, FolioMDNotificationReceiver.class);
        intent.setAction(ACTION_FIRE);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("channel", channelKey);
        intent.putExtra("deepLink", deepLink);
        intent.putExtra("notifId", reqCode);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, reqCode, intent, flags);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
            return true;
        } catch (SecurityException ex) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void cancelAlarm(Context ctx, String id) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        int reqCode = Math.abs(id.hashCode());
        Intent intent = new Intent(ctx, FolioMDNotificationReceiver.class);
        intent.setAction(ACTION_FIRE);
        int flags = PendingIntent.FLAG_NO_CREATE;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, reqCode, intent, flags);
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    public static int syncScheduledReminders(Context ctx, String itemsJson) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String oldRaw = prefs.getString(KEY_ITEMS, "[]");
        try {
            JSONArray oldArr = new JSONArray(oldRaw != null ? oldRaw : "[]");
            for (int i = 0; i < oldArr.length(); i++) {
                JSONObject prev = oldArr.optJSONObject(i);
                if (prev != null) cancelAlarm(ctx, prev.optString("id", ""));
            }
        } catch (Exception ignored) {
            // ignore stale cache
        }

        prefs.edit().putString(KEY_ITEMS, itemsJson != null ? itemsJson : "[]").apply();
        int scheduled = 0;
        try {
            JSONArray arr = new JSONArray(itemsJson != null ? itemsJson : "[]");
            for (int i = 0; i < arr.length() && i < 40; i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                boolean ok = scheduleAlarm(
                    ctx,
                    item.optString("id", "rem-" + i),
                    item.optString("title", "${appName} Reminder"),
                    item.optString("body", ""),
                    item.optLong("triggerAtMs", 0L),
                    item.optString("channel", "reminders"),
                    item.optString("deepLink", "timeline")
                );
                if (ok) scheduled++;
            }
        } catch (Exception ignored) {
            // ignore invalid JSON
        }
        return scheduled;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            String raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ITEMS, "[]");
            syncScheduledReminders(context, raw);
            FolioMDWidgetStore.updateAllWidgets(context);
            return;
        }
        if (ACTION_FIRE.equals(action)) {
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String channel = intent.getStringExtra("channel");
            String deepLink = intent.getStringExtra("deepLink");
            int notifId = intent.getIntExtra("notifId", (int) (System.currentTimeMillis() & 0xffff));
            postNotification(context, title, body, channel, deepLink, notifId);
        }
    }
}
`;
  writeFileEnsureDir(path.join(javaPkgDir, 'FolioMDNotificationReceiver.java'), notifReceiverJava);

  console.log(
    `✓ Generated ${ANDROID_WIDGET_SPECS.length} Android home-screen widgets & 3-channel scheduled notification receiver`
  );
}
