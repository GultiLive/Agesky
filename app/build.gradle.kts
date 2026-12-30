plugins {
    id("com.android.application")
}

// Every GitHub build gets a higher version, which the Play Store needs for each upload.
val run = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
val keyFile: String? = System.getenv("KEYSTORE_PATH")

android {
    namespace = "com.tepanti.agesky"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.tepanti.agesky"
        minSdk = 26
        targetSdk = 36
        versionCode = 100 + run
        versionName = "1.0.$run"
    }

    signingConfigs {
        if (keyFile != null && file(keyFile).exists()) {
            create("upload") {
                storeFile = file(keyFile)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = "upload"
                keyPassword = System.getenv("KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".test"   // the test app and the real app can sit side by side
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("upload") ?: signingConfigs.getByName("debug")
        }
    }

    buildFeatures { buildConfig = true }
    androidResources { noCompress += "woff2" }
    lint { abortOnError = false; checkReleaseBuilds = false }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions { unitTests.isReturnDefaultValues = true }
}

dependencies {
    implementation("androidx.core:core:1.15.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
