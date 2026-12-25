import type { Locale } from "./links";

type Check = { label: string; detail: string; pass: boolean };
type Issue = {
  title: string;
  where: string;
  after: "fixed" | "still" | "back";
};
type Run = {
  ask: string;
  calls: { tool: string; result: string }[];
  rows: [string, string][];
  answer: string;
};

export type LandingCopy = {
  meta: { title: string; description: string };
  skip: string;
  nav: {
    label: string;
    links: { label: string; href: string }[];
    source: string;
    install: string;
    menuOpen: string;
    menuClose: string;
    language: string;
  };
  sample: string;
  hero: {
    steps: [string, string, string];
    stepsLabel: string;
    lead: string;
    install: string;
    source: string;
    play: string;
    pause: string;
  };
  drops: {
    chart: string;
    title: string;
    note: string;
    day: (day: number, clicks: number) => string;
    list: string;
    rows: { page: string; clicks: string; cause: string; detail: string }[];
  };
  brief: {
    page: string;
    query: string;
    score: (passed: number, total: number) => string;
    checks: Check[];
    missing: string;
    searches: { query: string; seen: string }[];
  };
  result: {
    chart: string;
    slider: string;
    drag: string;
    changedOn: (day: number) => string;
    before: string;
    after: string;
    clicks: string;
    position: string;
    rest: string;
    verdict: { better: string; worse: string; unclear: string; early: string };
    caveat: string;
  };
  keywords: {
    title: string;
    lead: string;
    topics: string;
    groups: Record<"all" | "question" | "comparison" | "buying", string>;
    pick: string;
    picked: (count: number) => string;
    copy: string;
    copied: string;
    source: (found: number) => string;
  };
  audit: {
    title: string;
    lead: string;
    before: string;
    run: string;
    running: string;
    again: string;
    states: Record<"open" | "fixed" | "still" | "back", string>;
    summary: string;
    issues: Issue[];
    points: { title: string; text: string }[];
  };
  app: {
    title: string;
    lead: string;
    light: string;
    dark: string;
    slider: string;
    alt: string;
  };
  agent: {
    title: string;
    lead: string;
    clients: string;
    docs: string;
    you: string;
    choose: string;
    runs: Run[];
    readOnly: string;
  };
  keys: {
    title: string;
    lead: string;
    ready: (on: number, total: number) => string;
    cost: string;
    keys: { id: KeyId; name: string; price: string }[];
    features: { name: string; needs: KeyId[] }[];
    needs: string;
    or: string;
  };
  install: {
    title: string;
    lead: string;
    tabs: { local: string; docker: string; cloudflare: string };
    requires: { local: string; docker: string; cloudflare: string };
    open: string;
    copy: string;
    copied: string;
    guide: string;
    cloudflareText: string;
  };
  faq: { title: string; items: { q: string; a: string }[] };
  footer: {
    tagline: string;
    product: string;
    resources: string;
    project: string;
    built: string;
    company: string;
    privacy: string;
    terms: string;
  };
};

export type KeyId = "gsc" | "psi" | "cloro" | "bright" | "openrouter" | "dfs";

const en: LandingCopy = {
  meta: {
    title: "EchoSEO: the open-source SEO tool you run yourself",
    description:
      "See which pages dropped, learn what to fix, and check whether the fix worked. Open source, runs on your machine, and starts without paid data.",
  },
  skip: "Skip to content",
  nav: {
    label: "Main",
    links: [
      { label: "Try it", href: "/#try" },
      { label: "What is free", href: "/#keys" },
      { label: "Features", href: "/features" },
      { label: "Docs", href: "/docs" },
      { label: "Blog", href: "/blogs" },
    ],
    source: "GitHub",
    install: "Install",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    language: "Language",
  },
  sample: "Sample data",
  hero: {
    steps: ["See what dropped.", "Know what to fix.", "See if it worked."],
    stepsLabel: "Choose a step to see it in the app",
    lead: "EchoSEO is an open-source SEO tool you run yourself. Site audits, keyword ideas and linking domains work without paying for data.",
    install: "Install it free",
    source: "View source",
    play: "Play the tour",
    pause: "Pause the tour",
  },
  drops: {
    chart: "Search clicks per day falling by almost half in the last week",
    title: "Search clicks dropped",
    note: "in the last 7 days. A usual week has about 822.",
    day: (day, clicks) => `Day ${day + 1}: ${clicks} clicks`,
    list: "What lost clicks",
    rows: [
      {
        page: "/womens-running-shoes",
        clicks: "-204",
        cause: "Ranking lower",
        detail: "4.2 to 9.1",
      },
      {
        page: "/running-shoe-sizes",
        clicks: "-86",
        cause: "Shown less",
        detail: "-38% impressions",
      },
      {
        page: "/trail-shoes",
        clicks: "-42",
        cause: "Clicked less",
        detail: "CTR 6.1% to 3.4%",
      },
    ],
  },
  brief: {
    page: "/womens-running-shoes",
    query: "womens running shoes",
    score: (passed, total) => `${passed} of ${total} checks pass`,
    checks: [
      {
        label: "Title covers the search",
        detail: "The title says “Our collection”",
        pass: false,
      },
      {
        label: "H1 covers the search",
        detail: "The H1 says “New arrivals”",
        pass: false,
      },
      { label: "Page loads", detail: "200", pass: true },
      { label: "Indexing allowed", detail: "No noindex", pass: true },
      { label: "Canonical points here", detail: "Same address", pass: true },
      {
        label: "Description covers the search",
        detail: "148 characters",
        pass: true,
      },
    ],
    missing: "Searches the text does not cover",
    searches: [
      {
        query: "womens running shoes for flat feet",
        seen: "1,240 impressions",
      },
      { query: "wide toe box running shoes women", seen: "860 impressions" },
      { query: "how to choose womens running shoes", seen: "410 impressions" },
    ],
  },
  result: {
    chart: "Search clicks per day before and after the change",
    slider: "Day the change went live",
    drag: "Drag the change date",
    changedOn: (day) => `Changed on day ${day + 1}`,
    before: "Before",
    after: "After",
    clicks: "Clicks a week",
    position: "Average position",
    rest: "Rest of the site",
    verdict: {
      better: "Better than before the change.",
      worse: "Worse than before the change.",
      unclear: "No clear difference yet.",
      early: "Too early. A result needs 14 days of data.",
    },
    caveat:
      "Clicks to the rest of the site are shown too, so you can tell a good fix from a good month.",
  },
  keywords: {
    title: "What do your customers type into Google?",
    lead: "Pick a topic. EchoSEO collects Google's own suggestions and sorts them by what the person wants. Choose the ones worth a page and copy them.",
    topics: "Topic",
    groups: {
      all: "All",
      question: "Questions",
      comparison: "Comparisons",
      buying: "Ready to buy",
    },
    pick: "Select ideas to build a list",
    picked: (count) => `${count} selected`,
    copy: "Copy list",
    copied: "Copied",
    source: (found) =>
      `Real suggestions, read on 25 December 2026. ${found} found, some shown. In the app you can search any topic, with no key.`,
  },
  audit: {
    title: "“Fixed” is a claim. Scan again.",
    lead: "Most audits stop at a list of problems. EchoSEO reads the site again after your changes and checks every one.",
    before: "Marked as fixed by your team",
    run: "Scan again",
    running: "Reading the pages…",
    again: "Start over",
    states: {
      open: "Marked fixed",
      fixed: "Really fixed",
      still: "Still there",
      back: "Came back",
    },
    summary: "3 fixed, 1 still there, 1 came back.",
    issues: [
      {
        title: "Title is missing",
        where: "/womens-running-shoes",
        after: "fixed",
      },
      { title: "Page answers 404", where: "/sale-2025", after: "fixed" },
      { title: "Two H1 headings", where: "/trail-shoes", after: "still" },
      {
        title: "Images without alt text",
        where: "14 pages",
        after: "fixed",
      },
      { title: "Blocked by noindex", where: "/size-guide", after: "back" },
    ],
    points: [
      {
        title: "Each issue explains itself",
        text: "Why it matters, how to fix it, and a link to Google's own documentation.",
      },
      {
        title: "Scores stay honest",
        text: "If a scan could not finish, EchoSEO says so instead of showing a clean result.",
      },
    ],
  },
  app: {
    title: "The real thing, day or night.",
    lead: "Drag across a screenshot of rank tracking. Every screen has a light and a dark theme, in English and Vietnamese.",
    light: "Light",
    dark: "Dark",
    slider: "Compare the light and dark theme",
    alt: "Rank tracking in EchoSEO with visibility, positions and a chart of rankings over time",
  },
  agent: {
    title: "Let your AI agent do the digging.",
    lead: "EchoSEO speaks MCP, so Claude, Codex, Cursor and other clients can use its 35 tools on your data.",
    clients: "Works with any MCP client",
    docs: "Set up MCP",
    you: "You",
    choose: "Ask the agent",
    runs: [
      {
        ask: "Why did my traffic drop last week?",
        calls: [
          { tool: "get_search_drops", result: "3 pages lost 332 clicks" },
          {
            tool: "get_page_brief",
            result: "2 checks fail, 3 searches missing",
          },
        ],
        rows: [
          ["/womens-running-shoes", "4.2 to 9.1"],
          ["Title", "does not mention the search"],
        ],
        answer:
          "Most of the loss is one page that fell from 4.2 to 9.1. Its title says “Our collection”. Start there.",
      },
      {
        ask: "What should I write about next?",
        calls: [
          { tool: "suggest_keywords", result: "89 ideas for running shoes" },
          {
            tool: "get_search_console_performance",
            result: "6 already bring impressions",
          },
        ],
        rows: [
          ["how to choose running shoes size", "question"],
          ["running shoes vs walking shoes", "comparison"],
        ],
        answer:
          "Write the size guide first. You already appear for it at position 14 without a page that answers it.",
      },
      {
        ask: "Did last month's fix work?",
        calls: [
          { tool: "get_search_tasks", result: "1 page changed 31 days ago" },
        ],
        rows: [
          ["Clicks a week", "275 to 436"],
          ["Average position", "7.9 to 5.1"],
        ],
        answer:
          "Clicks to the page rose 59% while the rest of the site rose 12%, so the new title probably helped.",
      },
    ],
    readOnly: "The agent reads and suggests. It cannot change your website.",
  },
  keys: {
    title: "Start with no key. Add one when you need it.",
    lead: "Turn a service on to see what it adds. You pay that service directly, and EchoSEO takes nothing.",
    ready: (on, total) => `${on} of ${total} features ready`,
    cost: "You need",
    keys: [
      { id: "gsc", name: "Google Search Console", price: "Free" },
      { id: "psi", name: "Google PageSpeed", price: "Free" },
      { id: "cloro", name: "cloro.dev", price: "Free plan" },
      { id: "bright", name: "Bright Data", price: "5,000 free a month" },
      {
        id: "openrouter",
        name: "OpenRouter",
        price: "About $0.01 to $0.03 an answer",
      },
      { id: "dfs", name: "DataForSEO", price: "Paid, optional" },
    ],
    features: [
      { name: "Site audit and re-scan", needs: [] },
      { name: "Keyword ideas", needs: [] },
      { name: "Linking domains", needs: [] },
      { name: "Compare domains", needs: [] },
      { name: "MCP for AI agents", needs: [] },
      { name: "Search performance", needs: ["gsc"] },
      { name: "Traffic drop alerts", needs: ["gsc"] },
      { name: "Before and after a fix", needs: ["gsc"] },
      { name: "Lighthouse in audits", needs: ["psi"] },
      { name: "Rank tracking", needs: ["cloro", "dfs"] },
      { name: "Google Maps rank grid", needs: ["bright", "dfs"] },
      { name: "Mentions in AI answers", needs: ["cloro", "openrouter", "dfs"] },
      { name: "AI explanations", needs: ["openrouter"] },
      { name: "Search volume", needs: ["dfs"] },
      { name: "Backlink URLs", needs: ["dfs"] },
    ],
    needs: "Needs",
    or: "or",
  },
  install: {
    title: "Run it on your machine.",
    lead: "Four commands, no account, no card. Your data stays with you.",
    tabs: { local: "Try it now", docker: "Docker", cloudflare: "Cloudflare" },
    requires: {
      local: "Needs Git and Node.js 22 to 24",
      docker: "Needs Git and Docker",
      cloudflare: "Needs a Cloudflare account",
    },
    open: "Then open",
    copy: "Copy",
    copied: "Copied",
    guide: "Read the full guide",
    cloudflareText:
      "For a team, put EchoSEO on your own Cloudflare account, with sign-in and scheduled checks. The guide walks through each step.",
  },
  faq: {
    title: "Questions people ask first",
    items: [
      {
        q: "Is it really free?",
        a: "Yes. EchoSEO is open source under the MIT license, and you run it yourself. Some features need a data service that charges you directly. The list above shows which ones.",
      },
      {
        q: "Do I need DataForSEO?",
        a: "No. It only adds search volume, backlink URLs, competitor keywords and Brand Lookup. Everything else has a free or cheaper source.",
      },
      {
        q: "Does it replace Ahrefs or Semrush?",
        a: "Not fully. It has no database of its own the size of theirs. It covers audits, your own Search Console data, keyword ideas, linking domains and tracking, for a small team that does not need a big monthly plan.",
      },
      {
        q: "How finished is it?",
        a: "It is an alpha. The audit and the free data work today. Several paid services are built but have had little real use, and the roadmap says which.",
      },
      {
        q: "Is there a hosted version?",
        a: "Not right now. The hosted demo is paused, so installing it is the way to try the app.",
      },
      {
        q: "Who is behind it?",
        a: "VentraRocket, a team in Vietnam. EchoSEO is built on open-seo by every-app, also under MIT.",
      },
    ],
  },
  footer: {
    tagline: "Open-source SEO you run yourself.",
    product: "Product",
    resources: "Resources",
    project: "Project",
    built: "Built on open-seo",
    company: "Made by VentraRocket",
    privacy: "Privacy",
    terms: "Terms",
  },
};

const vi: LandingCopy = {
  meta: {
    title: "EchoSEO: công cụ SEO mã nguồn mở bạn tự chạy",
    description:
      "Thấy trang nào tụt, biết cần sửa gì, rồi xem sửa có tác dụng không. Mã nguồn mở, chạy trên máy của bạn, bắt đầu không cần mua dữ liệu.",
  },
  skip: "Tới nội dung chính",
  nav: {
    label: "Điều hướng chính",
    links: [
      { label: "Bấm thử", href: "/vi#try" },
      { label: "Không cần key", href: "/vi#keys" },
      { label: "AI agent", href: "/vi#agent" },
      { label: "Hỏi đáp", href: "/vi#faq" },
    ],
    source: "GitHub",
    install: "Cài đặt",
    menuOpen: "Mở menu",
    menuClose: "Đóng menu",
    language: "Ngôn ngữ",
  },
  sample: "Dữ liệu mẫu",
  hero: {
    steps: ["Thấy trang nào tụt.", "Biết cần sửa gì.", "Xem sửa có tác dụng."],
    stepsLabel: "Chọn một bước để xem trong app",
    lead: "EchoSEO là công cụ SEO mã nguồn mở, bạn tự chạy trên máy mình. Kiểm tra website, tìm từ khóa, xem ai trỏ liên kết về bạn: không tốn tiền mua dữ liệu.",
    install: "Cài thử miễn phí",
    source: "Xem mã nguồn",
    play: "Chạy phần giới thiệu",
    pause: "Dừng phần giới thiệu",
  },
  drops: {
    chart: "Lượt nhấp từ tìm kiếm mỗi ngày giảm gần một nửa trong tuần cuối",
    title: "Lượt nhấp từ tìm kiếm giảm",
    note: "trong 7 ngày qua. Một tuần bình thường có khoảng 822.",
    day: (day, clicks) => `Ngày ${day + 1}: ${clicks} lượt nhấp`,
    list: "Trang mất lượt nhấp",
    rows: [
      {
        page: "/giay-chay-bo-nu",
        clicks: "-204",
        cause: "Tụt vị trí",
        detail: "4,2 xuống 9,1",
      },
      {
        page: "/chon-size-giay",
        clicks: "-86",
        cause: "Hiển thị ít hơn",
        detail: "-38% hiển thị",
      },
      {
        page: "/giay-chay-trail",
        clicks: "-42",
        cause: "Ít được nhấp hơn",
        detail: "CTR 6,1% còn 3,4%",
      },
    ],
  },
  brief: {
    page: "/giay-chay-bo-nu",
    query: "giày chạy bộ nữ",
    score: (passed, total) => `Đạt ${passed}/${total} mục`,
    checks: [
      {
        label: "Tiêu đề có nội dung người ta tìm",
        detail: "Tiêu đề đang là “Bộ sưu tập mới”",
        pass: false,
      },
      {
        label: "H1 có nội dung người ta tìm",
        detail: "H1 đang là “Hàng mới về”",
        pass: false,
      },
      { label: "Trang mở được", detail: "200", pass: true },
      { label: "Cho phép lập chỉ mục", detail: "Không có noindex", pass: true },
      {
        label: "Canonical trỏ đúng trang này",
        detail: "Cùng địa chỉ",
        pass: true,
      },
      {
        label: "Mô tả có nội dung người ta tìm",
        detail: "148 ký tự",
        pass: true,
      },
    ],
    missing: "Từ khóa trang chưa nhắc tới",
    searches: [
      { query: "giày chạy bộ nữ cho người mới", seen: "1.240 hiển thị" },
      { query: "giày chạy bộ nữ êm chân", seen: "860 hiển thị" },
      { query: "cách chọn giày chạy bộ nữ", seen: "410 hiển thị" },
    ],
  },
  result: {
    chart: "Lượt nhấp từ tìm kiếm mỗi ngày, trước và sau khi sửa",
    slider: "Ngày sửa trang",
    drag: "Kéo ngày sửa",
    changedOn: (day) => `Sửa vào ngày ${day + 1}`,
    before: "Trước",
    after: "Sau",
    clicks: "Lượt nhấp mỗi tuần",
    position: "Vị trí trung bình",
    rest: "Phần còn lại của site",
    verdict: {
      better: "Tốt hơn trước khi sửa.",
      worse: "Kém hơn trước khi sửa.",
      unclear: "Chưa thấy khác biệt rõ.",
      early: "Còn sớm. Cần 14 ngày dữ liệu.",
    },
    caveat:
      "Có thêm lượt nhấp của phần còn lại, để bạn biết do sửa đúng hay do cả site cùng lên.",
  },
  keywords: {
    title: "Khách của bạn gõ gì vào Google?",
    lead: "Chọn một chủ đề. EchoSEO gom gợi ý của chính Google rồi chia theo điều người ta muốn. Bấm chọn những từ đáng viết và chép về dùng luôn.",
    topics: "Chủ đề",
    groups: {
      all: "Tất cả",
      question: "Câu hỏi",
      comparison: "So sánh",
      buying: "Muốn mua",
    },
    pick: "Bấm vào từ khóa để gom thành danh sách",
    picked: (count) => `Đã chọn ${count}`,
    copy: "Chép danh sách",
    copied: "Đã chép",
    source: (found) =>
      `Gợi ý thật, lấy ngày 25/12/2026. Tìm được ${found}, ở đây hiện một phần. Trong app bạn tìm được mọi chủ đề, không cần key.`,
  },
  audit: {
    title: "“Sửa rồi” thì phải quét lại mới biết.",
    lead: "Nhiều công cụ chỉ đưa danh sách lỗi rồi thôi. EchoSEO đọc lại website sau khi bạn sửa và kiểm tra từng lỗi một.",
    before: "Nhóm của bạn báo đã sửa",
    run: "Quét lại",
    running: "Đang đọc các trang…",
    again: "Làm lại",
    states: {
      open: "Báo đã sửa",
      fixed: "Sửa xong thật",
      still: "Vẫn còn",
      back: "Bị lại",
    },
    summary: "3 lỗi sửa xong, 1 vẫn còn, 1 bị lại.",
    issues: [
      { title: "Thiếu tiêu đề", where: "/giay-chay-bo-nu", after: "fixed" },
      { title: "Trang trả về 404", where: "/khuyen-mai-2025", after: "fixed" },
      { title: "Có hai thẻ H1", where: "/giay-chay-trail", after: "still" },
      { title: "Ảnh thiếu alt", where: "14 trang", after: "fixed" },
      { title: "Bị chặn bởi noindex", where: "/chon-size-giay", after: "back" },
    ],
    points: [
      {
        title: "Lỗi nào cũng có giải thích",
        text: "Vì sao quan trọng, sửa thế nào, kèm liên kết tới tài liệu của chính Google.",
      },
      {
        title: "Không tô hồng kết quả",
        text: "Lần quét nào chưa xong, EchoSEO nói thẳng là chưa xong, không hiện kết quả sạch.",
      },
    ],
  },
  app: {
    title: "Ảnh chụp thật, ngày hay đêm.",
    lead: "Kéo thanh giữa trên màn theo dõi thứ hạng. Màn nào cũng có nền sáng và nền tối, tiếng Việt và tiếng Anh.",
    light: "Sáng",
    dark: "Tối",
    slider: "So sánh nền sáng và nền tối",
    alt: "Màn theo dõi thứ hạng của EchoSEO với độ hiển thị, vị trí và biểu đồ thứ hạng theo thời gian",
  },
  agent: {
    title: "Để AI agent đi tìm nguyên nhân.",
    lead: "EchoSEO hỗ trợ MCP, nên Claude, Codex, Cursor và các ứng dụng khác dùng được 35 công cụ trên dữ liệu của bạn.",
    clients: "Dùng được với mọi ứng dụng hỗ trợ MCP",
    docs: "Cách kết nối MCP",
    you: "Bạn",
    choose: "Hỏi agent",
    runs: [
      {
        ask: "Sao tuần rồi traffic của tôi giảm?",
        calls: [
          { tool: "get_search_drops", result: "3 trang mất 332 lượt nhấp" },
          { tool: "get_page_brief", result: "2 mục chưa đạt, thiếu 3 từ khóa" },
        ],
        rows: [
          ["/giay-chay-bo-nu", "4,2 xuống 9,1"],
          ["Tiêu đề", "không nhắc tới từ khóa"],
        ],
        answer:
          "Phần lớn là do một trang tụt từ 4,2 xuống 9,1. Tiêu đề trang đang là “Bộ sưu tập mới”. Nên sửa từ đó.",
      },
      {
        ask: "Tôi nên viết bài gì tiếp?",
        calls: [
          { tool: "suggest_keywords", result: "67 ý tưởng về giày chạy bộ" },
          {
            tool: "get_search_console_performance",
            result: "6 từ đã có hiển thị",
          },
        ],
        rows: [
          ["cách chọn size giày chạy bộ", "câu hỏi"],
          ["giày chạy bộ giá rẻ", "muốn mua"],
        ],
        answer:
          "Viết bài chọn size trước. Bạn đang hiện ở vị trí 14 cho từ này mà chưa có trang nào trả lời.",
      },
      {
        ask: "Lần sửa tháng trước có tác dụng không?",
        calls: [
          { tool: "get_search_tasks", result: "1 trang đã sửa 31 ngày trước" },
        ],
        rows: [
          ["Lượt nhấp mỗi tuần", "275 lên 436"],
          ["Vị trí trung bình", "7,9 lên 5,1"],
        ],
        answer:
          "Lượt nhấp vào trang tăng 59% trong khi phần còn lại của site chỉ tăng 12%, nên nhiều khả năng tiêu đề mới có tác dụng.",
      },
    ],
    readOnly: "Agent chỉ đọc và gợi ý, không tự sửa website của bạn.",
  },
  keys: {
    title: "Bắt đầu không cần key. Cần gì thêm nấy.",
    lead: "Bật một dịch vụ để xem nó mở thêm gì. Bạn trả tiền thẳng cho dịch vụ đó, EchoSEO không thu gì.",
    ready: (on, total) => `${on}/${total} tính năng dùng được`,
    cost: "Bạn cần",
    keys: [
      { id: "gsc", name: "Google Search Console", price: "Miễn phí" },
      { id: "psi", name: "Google PageSpeed", price: "Miễn phí" },
      { id: "cloro", name: "cloro.dev", price: "Có gói miễn phí" },
      { id: "bright", name: "Bright Data", price: "5.000 lượt miễn phí/tháng" },
      {
        id: "openrouter",
        name: "OpenRouter",
        price: "Khoảng 0,01 đến 0,03 US$ mỗi câu",
      },
      { id: "dfs", name: "DataForSEO", price: "Trả phí, không bắt buộc" },
    ],
    features: [
      { name: "Kiểm tra và quét lại website", needs: [] },
      { name: "Ý tưởng từ khóa", needs: [] },
      { name: "Tên miền trỏ về bạn", needs: [] },
      { name: "So sánh tên miền", needs: [] },
      { name: "MCP cho AI agent", needs: [] },
      { name: "Hiệu suất tìm kiếm", needs: ["gsc"] },
      { name: "Báo khi traffic tụt", needs: ["gsc"] },
      { name: "So trước và sau khi sửa", needs: ["gsc"] },
      { name: "Lighthouse khi kiểm tra", needs: ["psi"] },
      { name: "Theo dõi thứ hạng", needs: ["cloro", "dfs"] },
      { name: "Thứ hạng trên bản đồ", needs: ["bright", "dfs"] },
      { name: "Được AI nhắc tới", needs: ["cloro", "openrouter", "dfs"] },
      { name: "AI giải thích lỗi", needs: ["openrouter"] },
      { name: "Lượng tìm kiếm", needs: ["dfs"] },
      { name: "Địa chỉ backlink", needs: ["dfs"] },
    ],
    needs: "Cần",
    or: "hoặc",
  },
  install: {
    title: "Chạy trên máy của bạn.",
    lead: "Bốn lệnh, không cần tài khoản, không cần thẻ. Dữ liệu ở lại trên máy bạn.",
    tabs: { local: "Thử ngay", docker: "Docker", cloudflare: "Cloudflare" },
    requires: {
      local: "Cần Git và Node.js 22 đến 24",
      docker: "Cần Git và Docker",
      cloudflare: "Cần tài khoản Cloudflare",
    },
    open: "Rồi mở",
    copy: "Chép",
    copied: "Đã chép",
    guide: "Xem hướng dẫn đầy đủ",
    cloudflareText:
      "Nếu dùng cho cả nhóm, đưa EchoSEO lên tài khoản Cloudflare của bạn để có đăng nhập và kiểm tra theo lịch. Tài liệu chỉ từng bước.",
  },
  faq: {
    title: "Những điều hay được hỏi",
    items: [
      {
        q: "Có miễn phí thật không?",
        a: "Có. EchoSEO là mã nguồn mở theo giấy phép MIT và bạn tự chạy. Một số tính năng cần dịch vụ dữ liệu, dịch vụ đó thu tiền thẳng của bạn. Bảng ở trên ghi rõ cái nào cần.",
      },
      {
        q: "Có phải mua DataForSEO không?",
        a: "Không. Nó chỉ thêm lượng tìm kiếm, địa chỉ backlink, từ khóa đối thủ và tra cứu thương hiệu. Phần còn lại đều có nguồn miễn phí hoặc rẻ hơn.",
      },
      {
        q: "Có thay được Ahrefs hay Semrush không?",
        a: "Không thay hoàn toàn. EchoSEO không có kho dữ liệu riêng lớn như họ. Nó lo phần kiểm tra website, dữ liệu Search Console của bạn, ý tưởng từ khóa, tên miền trỏ về và theo dõi, hợp với nhóm nhỏ chưa cần gói tháng đắt tiền.",
      },
      {
        q: "Đã hoàn thiện chưa?",
        a: "Đang là bản alpha. Phần kiểm tra website và dữ liệu miễn phí đã dùng được. Một số dịch vụ trả phí đã làm xong nhưng còn ít dùng thực tế, lộ trình ghi rõ cái nào.",
      },
      {
        q: "Có bản dùng ngay trên web không?",
        a: "Hiện chưa. Bản demo trên web đang tạm dừng, nên muốn dùng thử thì bạn cài về máy.",
      },
      {
        q: "Ai làm EchoSEO?",
        a: "VentraRocket, một nhóm ở Việt Nam. EchoSEO xây trên open-seo của every-app, cũng theo giấy phép MIT.",
      },
    ],
  },
  footer: {
    tagline: "SEO mã nguồn mở, bạn tự chạy.",
    product: "Sản phẩm",
    resources: "Tài liệu",
    project: "Dự án",
    built: "Xây trên open-seo",
    company: "Do VentraRocket làm",
    privacy: "Quyền riêng tư",
    terms: "Điều khoản",
  },
};

export const landingCopy: Record<Locale, LandingCopy> = { en, vi };
