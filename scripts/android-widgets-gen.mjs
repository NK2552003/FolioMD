import fs from 'node:fs';
import path from 'node:path';
import { generateWidgetPreviewImages } from './android-widget-previews.mjs';

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

export const ANDROID_WIDGET_SPECS = [
  {
    id: 'quick_capture',
    className: 'QuickCaptureWidgetProvider',
    label: 'FolioMD · Quick Capture',
    description: 'One-tap Liquid Glass bar for New Note, New Task, AI Chat, and Vault Search.',
    minWidth: '250dp',
    minHeight: '52dp',
    minResizeWidth: '180dp',
    minResizeHeight: '44dp',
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
    minResizeWidth: '180dp',
    minResizeHeight: '100dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'pomodoro',
    className: 'PomodoroWidgetProvider',
    label: 'FolioMD · Pomodoro Focus',
    description: 'Compact focus timer status, daily study minutes, and one-tap Start 25m.',
    minWidth: '120dp',
    minHeight: '110dp',
    minResizeWidth: '110dp',
    minResizeHeight: '100dp',
    targetCols: 2,
    targetRows: 2,
  },
  {
    id: 'deadlines',
    className: 'DeadlinesWidgetProvider',
    label: 'FolioMD · Tasks & Deadlines',
    description: 'Live upcoming @due tasks, @remind alerts, and exam milestones.',
    minWidth: '250dp',
    minHeight: '110dp',
    minResizeWidth: '180dp',
    minResizeHeight: '100dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'flashcard',
    className: 'FlashcardWidgetProvider',
    label: 'FolioMD · Daily Flashcard',
    description: 'Spaced-repetition study prompt and mastery counter on your home screen.',
    minWidth: '250dp',
    minHeight: '110dp',
    minResizeWidth: '180dp',
    minResizeHeight: '100dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'pedometer',
    className: 'PedometerWidgetProvider',
    label: 'FolioMD · Daily Steps',
    description: 'Compact daily step counter, goal progress bar, distance, and active kcal.',
    minWidth: '120dp',
    minHeight: '110dp',
    minResizeWidth: '110dp',
    minResizeHeight: '100dp',
    targetCols: 2,
    targetRows: 2,
  },
  {
    id: 'vault_stats',
    className: 'VaultStatsWidgetProvider',
    label: 'FolioMD · Vault Overview',
    description: 'Live 4-tile Liquid Glass counters for Notes, Words, Tags, and Open Tasks.',
    minWidth: '250dp',
    minHeight: '52dp',
    minResizeWidth: '180dp',
    minResizeHeight: '44dp',
    targetCols: 4,
    targetRows: 1,
  },
  {
    id: 'study_hub',
    className: 'StudyHubWidgetProvider',
    label: 'FolioMD · Study Launcher',
    description: 'Direct Liquid Glass dock to Notes, Databases, Knowledge Graph, and Study Suite.',
    minWidth: '250dp',
    minHeight: '52dp',
    minResizeWidth: '180dp',
    minResizeHeight: '44dp',
    targetCols: 4,
    targetRows: 1,
  },
  {
    id: 'pinned_note',
    className: 'PinnedNoteWidgetProvider',
    label: 'FolioMD · Pinned Note',
    description: 'Keep your pinned or starred note title and live excerpt right on home screen.',
    minWidth: '250dp',
    minHeight: '110dp',
    minResizeWidth: '180dp',
    minResizeHeight: '100dp',
    targetCols: 4,
    targetRows: 2,
  },
  {
    id: 'gpa',
    className: 'GpaWidgetProvider',
    label: 'FolioMD · GPA Tracker',
    description: 'Compact Liquid Glass tile showing projected term GPA, courses, and credits.',
    minWidth: '120dp',
    minHeight: '110dp',
    minResizeWidth: '110dp',
    minResizeHeight: '100dp',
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
  // 1. Adaptive Light & Dark iOS 26/27 Liquid Glass Color Tokens
  writeFileEnsureDir(
    path.join(resDir, 'values', 'widget_colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Light Mode: Luminous Frosted Pearl Liquid Glass -->
    <color name="widget_glass_top">#ECFFFFFF</color>
    <color name="widget_glass_bottom">#DAEBF2FC</color>
    <color name="widget_glass_rim">#F5FFFFFF</color>
    <color name="widget_glass_outline">#220F172A</color>
    <color name="widget_tile_bg">#A8FFFFFF</color>
    <color name="widget_tile_stroke">#200F172A</color>
    <color name="widget_accent_top">#2D76F8</color>
    <color name="widget_accent_bottom">#1D4ED8</color>
    <color name="widget_accent_rim">#55FFFFFF</color>
    <color name="widget_accent_soft">#1E1D4ED8</color>
    <color name="widget_green_soft">#1E16A34A</color>
    <color name="widget_text_primary">#0F172A</color>
    <color name="widget_text_secondary">#334155</color>
    <color name="widget_text_muted">#64748B</color>
    <color name="widget_text_accent">#1D4ED8</color>
    <color name="widget_text_green">#15803D</color>
    <color name="widget_text_amber">#B45309</color>
    <color name="widget_text_on_accent">#FFFFFF</color>
    <color name="widget_dot_accent">#2563EB</color>
    <color name="widget_dot_green">#16A34A</color>
    <color name="widget_dot_amber">#EA580C</color>
    <color name="widget_track_bg">#1E0F172A</color>
    <color name="widget_track_fill">#1D4ED8</color>
</resources>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'values-night', 'widget_colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Dark Mode: Smoked Obsidian Liquid Glass -->
    <color name="widget_glass_top">#E2202736</color>
    <color name="widget_glass_bottom">#D40F141F</color>
    <color name="widget_glass_rim">#3BFFFFFF</color>
    <color name="widget_glass_outline">#66000000</color>
    <color name="widget_tile_bg">#22FFFFFF</color>
    <color name="widget_tile_stroke">#26FFFFFF</color>
    <color name="widget_accent_top">#3B82F6</color>
    <color name="widget_accent_bottom">#2563EB</color>
    <color name="widget_accent_rim">#59FFFFFF</color>
    <color name="widget_accent_soft">#333B82F6</color>
    <color name="widget_green_soft">#2E22C55E</color>
    <color name="widget_text_primary">#F8FAFC</color>
    <color name="widget_text_secondary">#CBD5E1</color>
    <color name="widget_text_muted">#94A3B8</color>
    <color name="widget_text_accent">#60A5FA</color>
    <color name="widget_text_green">#4ADE80</color>
    <color name="widget_text_amber">#FBBF24</color>
    <color name="widget_text_on_accent">#FFFFFF</color>
    <color name="widget_dot_accent">#60A5FA</color>
    <color name="widget_dot_green">#4ADE80</color>
    <color name="widget_dot_amber">#FB923C</color>
    <color name="widget_track_bg">#2AFFFFFF</color>
    <color name="widget_track_fill">#60A5FA</color>
</resources>
`
  );

  // 2. Concentric Radii & Compact Spacing (automatically matches Android 12+ system squircle radius)
  writeFileEnsureDir(
    path.join(resDir, 'values', 'widget_dimens.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <dimen name="widget_outer_radius">22dp</dimen>
    <dimen name="widget_inner_radius">14dp</dimen>
    <dimen name="widget_pad">10dp</dimen>
    <dimen name="widget_pad_slim">8dp</dimen>
    <dimen name="widget_gap">5dp</dimen>
</resources>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'values-v31', 'widget_dimens.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <dimen name="widget_outer_radius">@android:dimen/system_app_widget_background_radius</dimen>
    <dimen name="widget_inner_radius">@android:dimen/system_app_widget_inner_radius</dimen>
</resources>
`
  );

  // 3. System-Inherited Typography Styles (ZERO hardcoded sp overrides — follows Android system font & scaling!)
  writeFileEnsureDir(
    path.join(resDir, 'values', 'widget_styles.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Hero metric: inherits Android system Large typography & tabular figures -->
    <style name="FolioWidgetHero" parent="@android:style/TextAppearance.DeviceDefault.Large">
        <item name="android:textStyle">bold</item>
        <item name="android:textColor">@color/widget_text_primary</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:fontFeatureSettings">tnum</item>
        <item name="android:maxLines">1</item>
        <item name="android:ellipsize">end</item>
    </style>

    <!-- Medium metric: inherits Android system Medium typography -->
    <style name="FolioWidgetMetric" parent="@android:style/TextAppearance.DeviceDefault.Medium">
        <item name="android:textStyle">bold</item>
        <item name="android:textColor">@color/widget_text_primary</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:fontFeatureSettings">tnum</item>
        <item name="android:maxLines">1</item>
        <item name="android:ellipsize">end</item>
    </style>

    <!-- Title / Header: inherits Android system Small bold typography -->
    <style name="FolioWidgetTitle" parent="@android:style/TextAppearance.DeviceDefault.Small">
        <item name="android:textStyle">bold</item>
        <item name="android:textColor">@color/widget_text_primary</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:maxLines">1</item>
        <item name="android:ellipsize">end</item>
    </style>

    <!-- Body / Row item: inherits Android system Small typography -->
    <style name="FolioWidgetBody" parent="@android:style/TextAppearance.DeviceDefault.Small">
        <item name="android:textColor">@color/widget_text_primary</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:ellipsize">end</item>
    </style>

    <!-- Secondary / Muted Caption: inherits Android system Small typography -->
    <style name="FolioWidgetCaption" parent="@android:style/TextAppearance.DeviceDefault.Small">
        <item name="android:textColor">@color/widget_text_muted</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:maxLines">1</item>
        <item name="android:ellipsize">end</item>
    </style>

    <!-- Action Pill Label: inherits Android system Small bold typography -->
    <style name="FolioWidgetPillText" parent="@android:style/TextAppearance.DeviceDefault.Small">
        <item name="android:textStyle">bold</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:maxLines">1</item>
        <item name="android:ellipsize">end</item>
        <item name="android:gravity">center</item>
    </style>
</resources>
`
  );

  // 4. Layered iOS 26/27 Liquid Glass Drawables (Day & Night Adaptive)
  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_glass_card.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- Subtle outer refractive glass hairline -->
    <item>
        <shape android:shape="rectangle">
            <solid android:color="@color/widget_glass_outline" />
            <corners android:radius="@dimen/widget_outer_radius" />
        </shape>
    </item>
    <!-- Translucent vertical frosted glass fill + bright specular inner rim -->
    <item
        android:top="0.75dp"
        android:bottom="0.75dp"
        android:left="0.75dp"
        android:right="0.75dp">
        <shape android:shape="rectangle">
            <gradient
                android:angle="270"
                android:startColor="@color/widget_glass_top"
                android:endColor="@color/widget_glass_bottom" />
            <stroke
                android:width="1dp"
                android:color="@color/widget_glass_rim" />
            <corners android:radius="@dimen/widget_outer_radius" />
        </shape>
    </item>
</layer-list>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_glass_tile.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_tile_bg" />
    <stroke android:width="0.75dp" android:color="@color/widget_tile_stroke" />
    <corners android:radius="@dimen/widget_inner_radius" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_glass_pill_accent.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="270"
        android:startColor="@color/widget_accent_top"
        android:endColor="@color/widget_accent_bottom" />
    <stroke android:width="0.75dp" android:color="@color/widget_accent_rim" />
    <corners android:radius="999dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_glass_pill_soft.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_accent_soft" />
    <corners android:radius="999dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_glass_pill_green.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_green_soft" />
    <corners android:radius="999dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_dot_accent.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="@color/widget_dot_accent" />
    <size android:width="7dp" android:height="7dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_dot_green.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="@color/widget_dot_green" />
    <size android:width="7dp" android:height="7dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_dot_amber.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="@color/widget_dot_amber" />
    <size android:width="7dp" android:height="7dp" />
</shape>
`
  );

  writeFileEnsureDir(
    path.join(resDir, 'drawable', 'widget_progress_drawable.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@android:id/background">
        <shape android:shape="rectangle">
            <solid android:color="@color/widget_track_bg" />
            <corners android:radius="999dp" />
        </shape>
    </item>
    <item android:id="@android:id/progress">
        <clip>
            <shape android:shape="rectangle">
                <solid android:color="@color/widget_track_fill" />
                <corners android:radius="999dp" />
            </shape>
        </clip>
    </item>
</layer-list>
`
  );

  // 5. Generate crisp iOS 27 Liquid Glass PNG preview cards for all 10 widgets
  //    (ensures HyperOS, MIUI, OneUI, OxygenOS, Nova & Android <12 widget pickers show real previews!)
  generateWidgetPreviewImages(resDir, ANDROID_WIDGET_SPECS);

  // 6. Widget Strings resource file (avoids clobbering Capacitor's strings.xml)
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

  // 7. AppWidgetProviderInfo XML for all 10 widgets (BOTH previewImage AND previewLayout!)
  for (const w of ANDROID_WIDGET_SPECS) {
    writeFileEnsureDir(
      path.join(resDir, 'xml', `widget_${w.id}_info.xml`),
      `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="${w.minWidth}"
    android:minHeight="${w.minHeight}"
    android:minResizeWidth="${w.minResizeWidth}"
    android:minResizeHeight="${w.minResizeHeight}"
    android:targetCellWidth="${w.targetCols}"
    android:targetCellHeight="${w.targetRows}"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_${w.id}"
    android:previewLayout="@layout/widget_${w.id}"
    android:previewImage="@drawable/widget_preview_${w.id}"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_${w.id}_desc" />
`
    );
  }

  // 8. 10 Compact, Zero-Waste, System-Scaled iOS 26/27 Liquid Glass Widget Layouts

  // Widget 1: Quick Capture (4x1 — sleek full-height 4-pill glass bar, zero dead space)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_quick_capture.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:padding="@dimen/widget_pad_slim">

    <TextView
        android:id="@+id/btn_qc_note"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_pill_accent"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="+ Note"
        android:textColor="@color/widget_text_on_accent" />

    <TextView
        android:id="@+id/btn_qc_task"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="+ Task"
        android:textColor="@color/widget_text_primary" />

    <TextView
        android:id="@+id/btn_qc_ai"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="AI Chat"
        android:textColor="@color/widget_text_primary" />

    <TextView
        android:id="@+id/btn_qc_search"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="Search"
        android:textColor="@color/widget_text_primary" />
</LinearLayout>
`
  );

  // Widget 2: Recent Notes (4x2 — compact header + 3 evenly weighted frosted glass rows)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_recent_notes.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="6dp">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="6dp"
            android:src="@drawable/widget_dot_accent"
            android:contentDescription="@null" />
        <TextView
            style="@style/FolioWidgetTitle"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Recent Notes" />
        <TextView
            android:id="@+id/btn_rn_new"
            style="@style/FolioWidgetPillText"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="10dp"
            android:paddingEnd="10dp"
            android:paddingTop="3dp"
            android:paddingBottom="3dp"
            android:background="@drawable/widget_glass_pill_accent"
            android:text="+ New"
            android:textColor="@color/widget_text_on_accent" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_1"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:layout_marginBottom="@dimen/widget_gap">
        <TextView
            android:id="@+id/rn_title_1"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1"
            android:text="Welcome to FolioMD" />
        <TextView
            android:id="@+id/rn_meta_1"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="320w"
            android:layout_marginStart="8dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_2"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:layout_marginBottom="@dimen/widget_gap">
        <TextView
            android:id="@+id/rn_title_2"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1"
            android:text="01 — Quick Setup &amp; Permissions" />
        <TextView
            android:id="@+id/rn_meta_2"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="410w"
            android:layout_marginStart="8dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/rn_row_3"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp">
        <TextView
            android:id="@+id/rn_title_3"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1"
            android:text="02 — Markdown, Math &amp; Diagrams" />
        <TextView
            android:id="@+id/rn_meta_3"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="540w"
            android:layout_marginStart="8dp" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 3: Pomodoro Focus (2x2 — compact square iOS Liquid Glass tile)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pomodoro.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="5dp"
            android:src="@drawable/widget_dot_accent"
            android:contentDescription="@null" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Focus"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/pomo_status"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="7dp"
            android:paddingEnd="7dp"
            android:paddingTop="2dp"
            android:paddingBottom="2dp"
            android:background="@drawable/widget_glass_pill_soft"
            android:text="Ready"
            android:textColor="@color/widget_text_accent"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center_vertical">
        <TextView
            android:id="@+id/pomo_timer"
            style="@style/FolioWidgetHero"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="25:00" />
        <TextView
            android:id="@+id/pomo_summary"
            style="@style/FolioWidgetCaption"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:text="0m · 0 sessions" />
    </LinearLayout>

    <TextView
        android:id="@+id/btn_pomo_start"
        style="@style/FolioWidgetPillText"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:paddingTop="6dp"
        android:paddingBottom="6dp"
        android:background="@drawable/widget_glass_pill_accent"
        android:text="Start 25m"
        android:textColor="@color/widget_text_on_accent" />
</LinearLayout>
`
  );

  // Widget 4: Tasks & Deadlines (4x2 — compact header + 3 evenly weighted frosted glass rows)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_deadlines.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="6dp">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="6dp"
            android:src="@drawable/widget_dot_amber"
            android:contentDescription="@null" />
        <TextView
            android:id="@+id/dl_header"
            style="@style/FolioWidgetTitle"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Tasks &amp; Deadlines" />
        <TextView
            android:id="@+id/btn_dl_add"
            style="@style/FolioWidgetPillText"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="10dp"
            android:paddingEnd="10dp"
            android:paddingTop="3dp"
            android:paddingBottom="3dp"
            android:background="@drawable/widget_glass_pill_accent"
            android:text="+ Add"
            android:textColor="@color/widget_text_on_accent" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_1"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:layout_marginBottom="@dimen/widget_gap">
        <TextView
            android:id="@+id/dl_title_1"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1"
            android:text="All caught up — add @due() or a task" />
        <TextView
            android:id="@+id/dl_due_1"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/widget_text_accent"
            android:textStyle="bold"
            android:layout_marginStart="8dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_2"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:layout_marginBottom="@dimen/widget_gap">
        <TextView
            android:id="@+id/dl_title_2"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1" />
        <TextView
            android:id="@+id/dl_due_2"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/dl_row_3"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingStart="10dp"
        android:paddingEnd="10dp">
        <TextView
            android:id="@+id/dl_title_3"
            style="@style/FolioWidgetBody"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:maxLines="1" />
        <TextView
            android:id="@+id/dl_due_3"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 5: Daily Flashcard (4x2 — header + frosted prompt card + accent pill)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_flashcard.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="6dp">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="6dp"
            android:src="@drawable/widget_dot_accent"
            android:contentDescription="@null" />
        <TextView
            android:id="@+id/fc_deck"
            style="@style/FolioWidgetTitle"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Daily Flashcard"
            android:textColor="@color/widget_text_accent" />
        <TextView
            android:id="@+id/fc_progress"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="8dp"
            android:paddingEnd="8dp"
            android:paddingTop="2dp"
            android:paddingBottom="2dp"
            android:background="@drawable/widget_glass_pill_soft"
            android:text="0/0"
            android:textColor="@color/widget_text_accent"
            android:textStyle="bold" />
    </LinearLayout>

    <TextView
        android:id="@+id/fc_question"
        style="@style/FolioWidgetBody"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:paddingTop="6dp"
        android:paddingBottom="6dp"
        android:text="Add Term :: Definition in any note or Study → Flashcards."
        android:maxLines="2"
        android:gravity="center_vertical" />

    <TextView
        android:id="@+id/btn_fc_study"
        style="@style/FolioWidgetPillText"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:paddingTop="6dp"
        android:paddingBottom="6dp"
        android:background="@drawable/widget_glass_pill_accent"
        android:text="Review Flashcards"
        android:textColor="@color/widget_text_on_accent" />
</LinearLayout>
`
  );

  // Widget 6: Pedometer & Steps (2x2 — compact square iOS Liquid Glass tile)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pedometer.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="5dp"
            android:src="@drawable/widget_dot_green"
            android:contentDescription="@null" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="Steps"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/ped_pct"
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="7dp"
            android:paddingEnd="7dp"
            android:paddingTop="2dp"
            android:paddingBottom="2dp"
            android:background="@drawable/widget_glass_pill_green"
            android:text="0%"
            android:textColor="@color/widget_text_green"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center_vertical">
        <TextView
            android:id="@+id/ped_steps"
            style="@style/FolioWidgetHero"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="0" />
        <TextView
            android:id="@+id/ped_goal"
            style="@style/FolioWidgetCaption"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:text="of 8,000 goal" />
    </LinearLayout>

    <ProgressBar
        android:id="@+id/ped_bar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="6dp"
        android:layout_marginBottom="6dp"
        android:max="100"
        android:progress="0"
        android:progressDrawable="@drawable/widget_progress_drawable" />

    <TextView
        android:id="@+id/ped_meta"
        style="@style/FolioWidgetCaption"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:textColor="@color/widget_text_secondary"
        android:text="0.00 km · 0 kcal" />
</LinearLayout>
`
  );

  // Widget 7: Vault Stats Overview (4x1 — sleek 4-tile Liquid Glass telemetry strip)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_vault_stats.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:padding="@dimen/widget_pad_slim">

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_notes"
            style="@style/FolioWidgetMetric"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Notes" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_words"
            style="@style/FolioWidgetMetric"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/widget_text_accent"
            android:text="0" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Words" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_tags"
            style="@style/FolioWidgetMetric"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/widget_text_green"
            android:text="0" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Tags" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:orientation="vertical"
        android:gravity="center">
        <TextView
            android:id="@+id/vs_tasks"
            style="@style/FolioWidgetMetric"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/widget_text_amber"
            android:text="0" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Tasks" />
    </LinearLayout>
</LinearLayout>
`
  );

  // Widget 8: Study Hub Launcher (4x1 — sleek full-height 4-tile Liquid Glass dock)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_study_hub.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:padding="@dimen/widget_pad_slim">

    <TextView
        android:id="@+id/btn_sh_notes"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_pill_accent"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="Notes"
        android:textColor="@color/widget_text_on_accent" />

    <TextView
        android:id="@+id/btn_sh_db"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="Tables"
        android:textColor="@color/widget_text_primary" />

    <TextView
        android:id="@+id/btn_sh_graph"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:layout_marginEnd="@dimen/widget_gap"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="Graph"
        android:textColor="@color/widget_text_primary" />

    <TextView
        android:id="@+id/btn_sh_study"
        style="@style/FolioWidgetPillText"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="6dp"
        android:paddingEnd="6dp"
        android:text="Study"
        android:textColor="@color/widget_text_primary" />
</LinearLayout>
`
  );

  // Widget 9: Pinned Note Card (4x2 — compact pill bar, crisp title + frosted inner excerpt)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_pinned_note.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:layout_marginBottom="5dp">
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="8dp"
            android:paddingEnd="8dp"
            android:paddingTop="2dp"
            android:paddingBottom="2dp"
            android:background="@drawable/widget_glass_pill_soft"
            android:text="Pinned"
            android:textColor="@color/widget_text_accent"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/pn_title"
            style="@style/FolioWidgetTitle"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:layout_marginStart="8dp"
            android:text="Welcome to FolioMD" />
    </LinearLayout>

    <TextView
        android:id="@+id/pn_excerpt"
        style="@style/FolioWidgetBody"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_glass_tile"
        android:paddingStart="10dp"
        android:paddingEnd="10dp"
        android:paddingTop="8dp"
        android:paddingBottom="8dp"
        android:text="Pin or star any note in FolioMD to keep its live summary on your home screen."
        android:textColor="@color/widget_text_secondary"
        android:maxLines="3" />
</LinearLayout>
`
  );

  // Widget 10: GPA Tracker (2x2 — compact square iOS Liquid Glass tile)
  writeFileEnsureDir(
    path.join(resDir, 'layout', 'widget_gpa.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@android:id/background"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_glass_card"
    android:clipToOutline="true"
    android:orientation="vertical"
    android:padding="@dimen/widget_pad">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">
        <ImageView
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:layout_marginEnd="5dp"
            android:src="@drawable/widget_dot_accent"
            android:contentDescription="@null" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="GPA"
            android:textStyle="bold" />
        <TextView
            style="@style/FolioWidgetCaption"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:paddingStart="7dp"
            android:paddingEnd="7dp"
            android:paddingTop="2dp"
            android:paddingBottom="2dp"
            android:background="@drawable/widget_glass_pill_soft"
            android:text="/ 4.0"
            android:textColor="@color/widget_text_accent"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center_vertical">
        <TextView
            android:id="@+id/gpa_value"
            style="@style/FolioWidgetHero"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:textColor="@color/widget_text_accent"
            android:text="0.00" />
    </LinearLayout>

    <ProgressBar
        android:id="@+id/gpa_bar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="6dp"
        android:layout_marginBottom="6dp"
        android:max="100"
        android:progress="0"
        android:progressDrawable="@drawable/widget_progress_drawable" />

    <TextView
        android:id="@+id/gpa_meta"
        style="@style/FolioWidgetCaption"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:textColor="@color/widget_text_secondary"
        android:text="0 courses · 0 cr" />
</LinearLayout>
`
  );

  // 9. FolioMDWidgetStore.java — unified state store, deep-link builder, and renderer for all 10 widgets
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
        String safeLink = (deepLink != null && deepLink.matches("^[a-zA-Z0-9/_%-]{1,160}$"))
            ? deepLink
            : "editor";
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse("foliomd://" + safeLink));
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

    private static String fmtCompact(int value) {
        if (value >= 10000) {
            return String.format(Locale.US, "%.1fk", value / 1000.0);
        }
        return fmtInt(value);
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
            rv.setTextViewText(R.id.pomo_summary, todayMin + "m · " + totalSessions + " sessions");
            rv.setOnClickPendingIntent(android.R.id.background, buildDeepLinkIntent(ctx, "pomodoro", baseReq + 1));
            rv.setOnClickPendingIntent(R.id.btn_pomo_start, buildDeepLinkIntent(ctx, "pomodoro-start", baseReq + 2));
            return rv;
        }

        if ("deadlines".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_deadlines);
            int openTasks = s.optInt("openTasks", 0);
            rv.setTextViewText(R.id.dl_header, openTasks > 0 ? "Tasks (" + openTasks + ")" : "Tasks & Deadlines");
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
                    rv.setTextViewText(titleIds[i], "All caught up — add @due() or a task");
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
            rv.setTextViewText(R.id.fc_deck, deck.isEmpty() ? "Daily Flashcard" : deck);
            rv.setTextViewText(R.id.fc_progress, mastered + "/" + total);
            rv.setTextViewText(
                R.id.fc_question,
                front.isEmpty() ? "Add cards with Term :: Definition in any note." : front
            );
            rv.setOnClickPendingIntent(android.R.id.background, buildDeepLinkIntent(ctx, "flashcards", baseReq + 1));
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
            rv.setTextViewText(R.id.ped_goal, "of " + fmtInt(goal) + " goal");
            rv.setTextViewText(R.id.ped_pct, pct + "%");
            rv.setProgressBar(R.id.ped_bar, 100, Math.min(100, Math.max(0, pct)), false);
            rv.setTextViewText(R.id.ped_meta, dist + " km · " + kcal + " kcal");
            rv.setOnClickPendingIntent(android.R.id.background, buildDeepLinkIntent(ctx, "pedometer", baseReq + 1));
            return rv;
        }

        if ("vault_stats".equals(widgetId)) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_vault_stats);
            rv.setTextViewText(R.id.vs_notes, fmtCompact(s.optInt("totalNotes", 0)));
            rv.setTextViewText(R.id.vs_words, fmtCompact(s.optInt("totalWords", 0)));
            rv.setTextViewText(R.id.vs_tags, fmtCompact(s.optInt("totalTags", 0)));
            rv.setTextViewText(R.id.vs_tasks, fmtCompact(s.optInt("openTasks", 0)));
            rv.setOnClickPendingIntent(android.R.id.background, buildDeepLinkIntent(ctx, "explorer", baseReq + 1));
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
                android.R.id.background,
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
            int barPct = 0;
            try {
                barPct = (int) Math.round(Math.min(4.0, Math.max(0.0, Double.parseDouble(val))) * 25.0);
            } catch (Exception ignored) {
                barPct = 0;
            }
            rv.setTextViewText(R.id.gpa_value, val);
            rv.setProgressBar(R.id.gpa_bar, 100, barPct, false);
            rv.setTextViewText(R.id.gpa_meta, courseCount + " courses · " + credits + " cr");
            rv.setOnClickPendingIntent(android.R.id.background, buildDeepLinkIntent(ctx, "gpa", baseReq + 1));
            return rv;
        }

        return null;
    }
}
`;
  writeFileEnsureDir(path.join(javaPkgDir, 'FolioMDWidgetStore.java'), widgetStoreJava);

  // 10. Generate the 10 lean AppWidgetProvider subclasses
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

  // 11. FolioMDNotificationReceiver.java — 3 Android channels + AlarmManager background scheduling + Boot restore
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
        String trimmedLink = deepLink != null ? deepLink.trim() : "";
        String safeLink = trimmedLink.matches("^[a-zA-Z0-9/_%-]{1,160}$") ? trimmedLink : "editor";
        String safeTitle = title != null && !title.isEmpty()
            ? title.substring(0, Math.min(title.length(), 140))
            : "${appName}";
        String safeBody = body != null ? body.substring(0, Math.min(body.length(), 400)) : "";
        PendingIntent tapIntent = FolioMDWidgetStore.buildDeepLinkIntent(ctx, safeLink, notifId);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, channelId)
            .setSmallIcon(R.drawable.ic_stat_foliomd)
            .setColor(0xFF1D4ED8)
            .setContentTitle(safeTitle)
            .setContentText(safeBody)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
            .setPriority(CHANNEL_STUDY.equals(channelId) ? NotificationCompat.PRIORITY_DEFAULT : NotificationCompat.PRIORITY_HIGH)
            .setCategory(CHANNEL_POMODORO.equals(channelId) ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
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
    `✓ Generated ${ANDROID_WIDGET_SPECS.length} iOS-27 Liquid Glass Android widgets (adaptive day/night, system-scaled typography, previewLayout + previewImage PNGs) & 3-channel notifications`
  );
}
