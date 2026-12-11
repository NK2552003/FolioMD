plugins {
    id("com.android.application")
}

android {
    namespace = "com.nk2552003.foliomd"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.nk2552003.foliomd"
        minSdk = 24
        targetSdk = 36
        versionCode = 10300
        versionName = "1.3.0"
    }

    signingConfigs {
        create("debugConfig") {
            storeFile = file("${rootDir}/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debugConfig")
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    androidResources {
        noCompress += listOf("js", "css", "html", "svg", "woff", "woff2", "ttf", "json", "webmanifest")
    }
}

val syncWebDistToAssets by tasks.registering(Sync::class) {
    val distDir = file("${rootDir}/dist")
    onlyIf { distDir.exists() }
    from(distDir)
    into(layout.projectDirectory.dir("src/main/assets/public"))
    exclude("sw.js", "workbox-*.js")
}

tasks.named("preBuild") {
    dependsOn(syncWebDistToAssets)
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-splashscreen:1.0.1")
}
