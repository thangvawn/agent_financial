// These unmodified editions and their notices ship in public/learning-assets/books.
const directory = '/learning-assets/books/'

export const FULL_PDF_BOOKS = [
  {
    book_id: 'sec-saving-and-investing',
    title: 'Saving and Investing',
    author: 'U.S. Securities and Exchange Commission',
    topics: ['stocks', 'saving', 'etfs_funds'],
    summary: 'Cẩm nang về tiết kiệm và đầu tư, gồm quỹ tương hỗ, quỹ chỉ số và ảnh hưởng của phí tại Hoa Kỳ.',
    pages: 32,
    source_url: 'https://www.govinfo.gov/app/details/GOVPUB-SE-PURL-gpo28779',
  },
  {
    book_id: 'cfpb-your-money-your-goals',
    title: 'Your Money, Your Goals',
    author: 'Consumer Financial Protection Bureau',
    topics: ['budgeting', 'saving'],
    summary: 'Sổ tay tài chính cá nhân với bài tập về dòng tiền, tiết kiệm và quản lý nợ trong bối cảnh Hoa Kỳ.',
    pages: 244,
    source_url: 'https://www.consumerfinance.gov/consumer-tools/educator-tools/your-money-your-goals/toolkit/',
  },
  {
    book_id: 'grinstead-snell-probability',
    title: 'Grinstead and Snell’s Introduction to Probability',
    author: 'Charles M. Grinstead, J. Laurie Snell',
    topics: ['quantitative_finance', 'probability', 'statistics'],
    summary: 'Giáo trình xác suất về kỳ vọng, phương sai, mô phỏng và chuỗi Markov, kèm bài tập. Bản của dự án CHANCE, năm 2006.',
    pages: 518,
    source_url: 'https://math.dartmouth.edu/~prob/prob/prob.pdf',
  },
].map(book => ({
  ...book,
  language: 'en',
  content_role: 'fulltext',
  file_name: book.book_id + '.pdf',
  pdf_url: directory + book.book_id + '.pdf',
  attribution_url: directory + 'sources.txt',
}))
