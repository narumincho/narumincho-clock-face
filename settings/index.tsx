/**
 * TextInput の値 (`{"name":"10月 October oktobro","value":"10"}` や `{"name":"10"}`)
 * から数値を取り出す. 未入力や読めない値なら undefined
 */
const readNumberSetting = (raw: string | undefined): number | undefined => {
  if (raw === undefined) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw);
    const text = typeof parsed === "object" && parsed !== null
      ? String(parsed.value !== undefined ? parsed.value : parsed.name)
      : String(parsed);
    const value = Number.parseInt(text, 10);
    return Number.isFinite(value) ? value : undefined;
  } catch (e) {
    return undefined;
  }
};

/** 指定した年月の日数. 年や月が未入力なら, ありうる最大の日数を返す */
const daysInMonth = (
  year: number | undefined,
  month: number | undefined,
): number => {
  if (month === undefined || month < 1 || month > 12) {
    return 31;
  }
  if (year === undefined) {
    return [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  }
  return new Date(year, month, 0).getDate();
};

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
        Array.from({
          length: daysInMonth(
            readNumberSetting(settings.birthYear),
            readNumberSetting(settings.birthMonth),
          ),
        }, (_, i) => {
          const day = 1 + i;
          return { name: `${day}`, value: `${day}` };
        }).filter((option) => value ? option.name.includes(value) : true)
      }
    />
    <Text>
      誕生日を入力すると, 生まれてからの日数 (tagoj) と年数 (jaroj) に反映されます
    </Text>
    <Link source="https://github.com/narumincho/narumincho-clock-face">GitHub narumincho/narumincho-clock-face</Link>
  </Page>
));
