/**
 * plugins/vuetify.js
 *
 * Vuetify configuration with Forest Sanctuary light theme
 */

// Composables
import { createVuetify } from 'vuetify'
import { zhHant } from 'vuetify/locale'

// Styles
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'

const forestSanctuary = {
    dark: false,
    colors: {
        'background': '#F3F6F0',
        'surface': '#FBFDF9',
        'surface-bright': '#FFFFFF',
        'surface-light': '#EEF4EA',
        'surface-variant': '#E4ECE0',
        'on-surface-variant': '#4E6355',
        'primary': '#2F6F4E',
        'primary-darken-1': '#23553B',
        'secondary': '#B87A3D',
        'secondary-darken-1': '#96612D',
        'error': '#C25450',
        'info': '#4C7C8A',
        'success': '#3E825B',
        'warning': '#C98A3A',
        'on-background': '#1F3025',
        'on-surface': '#1F3025',
        'on-primary': '#FBFDF9',
        'on-secondary': '#FFFBF5',
    },
    variables: {
        'border-color': '#2F523A',
        'border-opacity': 0.12,
        'high-emphasis-opacity': 0.92,
        'medium-emphasis-opacity': 0.68,
        'disabled-opacity': 0.38,
    },
}

export default createVuetify({
    theme: {
        defaultTheme: 'forestSanctuary',
        themes: {
            forestSanctuary,
        },
    },
    locale: {
        locale: 'zhHant',
        messages: { zhHant },
    },
    defaults: {
        VCard: {
            rounded: 'xl',
            elevation: 0,
        },
        VBtn: {
            rounded: 'pill',
        },
        VTextField: {
            color: 'primary',
            rounded: 'lg',
        },
        VChip: {
            rounded: 'pill',
        },
    },
})
