registerSettingsPage(({ settings }) => (
  <Page>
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
      placeholder="1"
      onAutocomplete={(value) => [
        { name: "1月 January januaro", value: "1" },
        { name: "2月 February februaro", value: "2" },
        { name: "3月 March marto", value: "3" },
        { name: "4月 April aprilo", value: "4" },
        { name: "5月 May majo", value: "5" },
        { name: "6月 June junio", value: "6" },
        { name: "7月 July julio", value: "7" },
        { name: "8月 August aŭgusto", value: "8" },
        { name: "9月 September septembro", value: "9" },
        { name: "10月 October oktobro", value: "10" },
        { name: "11月 November novembro", value: "11" },
        { name: "12月 December decembro", value: "12" },
      ].filter((option) => value ? option.name.includes(value) : true)}
    />
    <TextInput
      settingsKey="birthDay"
      title="birth day"
      label="birth day"
      placeholder="1"
      onAutocomplete={(value) => 
        Array.from({length: [
          31, // January
          29, // February
          31, // March
          30, // April
          31, // May
          30, // June
          31, // July
          31, // August
          30, // September
          31, // October
          30, // November
          31, // December
        ][Number.parseInt(JSON.parse(settings.birthMonth).value || '1') - 1]}, (_, i) => {
          const day = 1 + i;
          return { name: `${day}`, value: `${day}` };
        }).filter((option) => value ? option.name.includes(value) : true)
      }
    />
    <Link source="https://github.com/narumincho/narumincho-clock-face">GitHub narumincho/narumincho-clock-face</Link>
  </Page>
));
