registerSettingsPage(({ settings }) => (
  <Page>
    <Section
      title={
        <Text bold align="center">
          App Settings
        </Text>
      }
    >
      <TextInput
        settingsKey="birthYear"
        title="birth year"
        label="birth year"
        placeholder="1990"
        onAutocomplete={(value) => 
          Array.from({length: 110}, (_, i) => {
            const year = 1920 + i;
            return { name: `${year}`, value: `${year}` };
          }).filter((option) => value ? option.name.includes(value) : true)
        }
      />
      <TextInput
        settingsKey="birthMonth"
        title="birth month"
        label="birth month"
        placeholder="1990"
        onAutocomplete={(value) => [
          { name: "1月 January", value: "1" },
          { name: JSON.stringify(settings['birthYear']), value: 'wip' }
        ]}
      />
      <TextInput
        settingsKey="birthDay"
        title="birth day"
        label="birth day"
        placeholder="1"
        onAutocomplete={(value) => 
          Array.from({length: 110}, (_, i) => {
            const year = 1920 + i;
            return { name: `${year}`, value: `${year}` };
          }).filter((option) => value ? option.name.includes(value) : true)
        }
      />
      <Link source="https://github.com/narumincho/narumincho-clock-face">GitHub narumincho/narumincho-clock-face</Link>
    </Section>
  </Page>
));
