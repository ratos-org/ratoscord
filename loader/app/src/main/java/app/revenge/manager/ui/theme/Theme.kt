package app.revenge.manager.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import app.revenge.manager.domain.manager.PreferenceManager
import app.revenge.manager.domain.manager.Theme
import org.koin.androidx.compose.get

internal val RatosDarkScheme = darkColorScheme(
    primary = Color(0xFF18C46C),
    onPrimary = Color(0xFF050506),
    primaryContainer = Color(0xFF00654D),
    onPrimaryContainer = Color(0xFFF5FFF9),
    secondary = Color(0xFFA8B5AE),
    onSecondary = Color(0xFF050506),
    tertiary = Color(0xFFC7D2CC),
    onTertiary = Color(0xFF050506),
    background = Color(0xFF050506),
    onBackground = Color(0xFFF5FFF9),
    surface = Color(0xFF101210),
    onSurface = Color(0xFFF5FFF9),
    surfaceVariant = Color(0xFF1A1D1B),
    onSurfaceVariant = Color(0xFFABBBB3),
    outline = Color(0xFF4C6259),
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
    background = Color(0xFFF5FAF7),
    onBackground = Color(0xFF0A211A),
    surface = Color.White,
    onSurface = Color(0xFF0A211A),
    surfaceVariant = Color(0xFFE6F2EB),
    onSurfaceVariant = Color(0xFF4C6259),
    outline = Color(0xFF72877D),
    error = Color(0xFF9C2A31),
    onError = Color.White
)

internal val RatosShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp)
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
        shapes = RatosShapes,
        content = content
    )
}
