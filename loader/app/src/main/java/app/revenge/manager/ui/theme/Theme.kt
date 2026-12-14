package app.revenge.manager.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import app.revenge.manager.domain.manager.PreferenceManager
import app.revenge.manager.domain.manager.Theme
import org.koin.androidx.compose.get

internal val RatosDarkScheme = darkColorScheme(
    primary = Color(0xFF51DE73),
    onPrimary = Color(0xFF04271E),
    primaryContainer = Color(0xFF00654D),
    onPrimaryContainer = Color(0xFFF5FFF9),
    secondary = Color(0xFF9DF1C6),
    onSecondary = Color(0xFF04271E),
    tertiary = Color(0xFF9ED0DD),
    onTertiary = Color(0xFF04271E),
    background = Color(0xFF080D0B),
    onBackground = Color(0xFFF5FFF9),
    surface = Color(0xFF101815),
    onSurface = Color(0xFFF5FFF9),
    surfaceVariant = Color(0xFF192821),
    onSurfaceVariant = Color(0xFFABBBB3),
    outline = Color(0xFF60796D),
    error = Color(0xFFFCA5AC),
    onError = Color(0xFF5E1520)
)

internal val RatosLightScheme = lightColorScheme(
    primary = Color(0xFF00654D),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE6F2EB),
    onPrimaryContainer = Color(0xFF0A211A),
    secondary = Color(0xFF4C6259),
    onSecondary = Color.White,
    tertiary = Color(0xFF035368),
    onTertiary = Color.White,
    background = Color.White,
    onBackground = Color(0xFF0A211A),
    surface = Color(0xFFF5FAF7),
    onSurface = Color(0xFF0A211A),
    surfaceVariant = Color(0xFFE6F2EB),
    onSurfaceVariant = Color(0xFF4C6259),
    outline = Color(0xFF72877D),
    error = Color(0xFF9C2A31),
    onError = Color.White
)

@Composable
fun RevengeManagerTheme(
    content: @Composable () -> Unit
) {
    val prefs = get<PreferenceManager>()
    val dynamicColor = prefs.monet
    val darkTheme = when (prefs.theme) {
        Theme.SYSTEM -> isSystemInDarkTheme()
        Theme.DARK -> true
        Theme.LIGHT -> false
    }

    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }

        darkTheme -> RatosDarkScheme
        else -> RatosLightScheme
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
