import vuetify from 'eslint-config-vuetify'

export default vuetify(
    {
        ts: false,
    },
    {
        files: ['**/*.vue'],
        rules: {
            'vue/multiline-html-element-content-newline': 'error',
            'vue/html-closing-bracket-newline': ['error', {
                singleline: 'never',
                multiline: 'never',
            }],
            'vue/html-indent': ['error', 4],
            'vue/script-indent': ['error', 4, {
                baseIndent: 1,
                switchCase: 1,
            }],
        },
    },
    {
        rules: {
            '@stylistic/indent-binary-ops': ['error', 4],
        },
    },
    {
        files: ['**/*.{js,mjs,cjs}'],
        rules: {
            '@stylistic/indent': ['error', 4],
        },
    },
)
