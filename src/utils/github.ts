import { GraphQLClient } from 'graphql-request';

export interface ContributionDay {
  color: string;
  contributionCount: number;
  date: string;
}

export interface ContributionWeek {
  contributionDays: ContributionDay[];
}

export interface ContributionCalendar {
  weeks: ContributionWeek[];
}

export interface ContributionsCollection {
  contributionCalendar: ContributionCalendar;
}

export interface GitHubUser {
  contributionsCollection: ContributionsCollection;
}

export interface GitHubResponse {
  viewer: GitHubUser;
}

const GITHUB_GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const CONTRIBUTIONS_QUERY = `
  query {
    viewer {
      contributionsCollection {
        contributionCalendar {
          weeks {
            contributionDays {
              color
              contributionCount
              date
            }
          }
        }
      }
    }
  }
`;

export class GitHubAPI {
  private client: GraphQLClient;

  constructor(token: string) {
    this.client = new GraphQLClient(GITHUB_GRAPHQL_ENDPOINT, {
      headers: {
        authorization: `Bearer ${token}`,
      },
    });
  }

  async fetchContributions(): Promise<ContributionDay[][]> {
    try {
      const data: GitHubResponse = await this.client.request(CONTRIBUTIONS_QUERY);
      
      console.log('Raw GraphQL Response:', data);
      console.log('Contribution Calendar:', data.viewer.contributionsCollection.contributionCalendar);
      
      // Transform the nested structure into a 2D array
      const weeks = data.viewer.contributionsCollection.contributionCalendar.weeks;
      
      console.log('Weeks array:', weeks);
      console.log('Number of weeks:', weeks.length);
      console.log('First week sample:', weeks[0]);
      console.log('First day sample:', weeks[0]?.contributionDays[0]);
      
      const transformedData = weeks.map(week => week.contributionDays);
      console.log('Transformed 2D array:', transformedData);
      console.log('Total days:', transformedData.flat().length);
      
      return transformedData;
    } catch (error) {
      console.error('Error fetching contributions:', error);
      throw new Error('Failed to fetch contributions. Please check your token and try again.');
    }
  }
}

// Validate GitHub token format
export const isValidGitHubToken = (token: string): boolean => {
  // GitHub classic tokens start with 'ghp_' and are 40 characters
  // GitHub fine-grained tokens start with 'github_pat_' and are longer
  return /^(ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]+)$/.test(token);
};