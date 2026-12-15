import { semanticColors } from "@ui/color";
import { createStyles } from "@ui/styles";
import { View, ViewProps } from "react-native";

const useStyles = createStyles({
    card: {
        backgroundColor: semanticColors.CARD_SECONDARY_BG ?? semanticColors.BG_BASE_TERTIARY,
        borderColor: semanticColors.BORDER_SUBTLE,
        borderRadius: 16,
        borderWidth: 1,
        padding: 16
    },
    strongBorder: {
        borderColor: semanticColors.BORDER_STRONG ?? semanticColors.BORDER_SUBTLE,
        borderWidth: 1
    }
});

interface CardProps extends ViewProps {
    border?: "strong";
}

export default function Card({ border, style, ...props }: CardProps) {
    const styles = useStyles();

    return <View {...props} style={[styles.card, border === "strong" && styles.strongBorder, style]} />;
}
