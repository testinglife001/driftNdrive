import React, { useState, useEffect, useMemo } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import {
  Calendar,
  Download,
  Users,
  Heart,
  Share2,
  MousePointer2,
  BarChart3,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import SocialAnalyticsCard from '../../components/social/analytics/SocialAnalyticsCard';
import SocialChart from '../../components/social/analytics/SocialChart';
import socialApi from '../../api/socialApi';
import { Loader } from '../../components/ui/Loader';
import { cn } from '../../utils/cn';

const DEFAULT_ANALYTICS = {
  stats: [
    { title: 'Followers', value: '12,842', trend: 'up', trendValue: '14.2', icon: Users, color: 'bg-blue-600' },
    { title: 'Engagement', value: '4.8%', trend: 'up', trendValue: '2.1', icon: Heart, color: 'bg-pink-500' },
    { title: 'Reach', value: '85.2K', trend: 'down', trendValue: '3.5', icon: Share2, color: 'bg-indigo-600' },
    { title: 'Clicks', value: '2,410', trend: 'up', trendValue: '8.7', icon: MousePointer2, color: 'bg-emerald-600' },
  ],
  chartData: [
    { label: 'Mon', value: 450 },
    { label: 'Tue', value: 600 },
    { label: 'Wed', value: 520 },
    { label: 'Thu', value: 800 },
    { label: 'Fri', value: 750 },
    { label: 'Sat', value: 950 },
    { label: 'Sun', value: 850 },
  ],
  platformDistribution: [
    { name: 'Facebook', value: 65, color: 'bg-blue-600' },
    { name: 'Instagram', value: 25, color: 'bg-pink-500' },
    { name: 'LinkedIn', value: 10, color: 'bg-blue-800' },
  ],
  campaigns: [
    { name: 'Brand Awareness', metric: 'Reach', value: '120K', change: '+12%', status: 'On track' },
    { name: 'Product Launch', metric: 'Engagement', value: '6.2%', change: '+4.1%', status: 'Boosted' },
    { name: 'Community Growth', metric: 'Followers', value: '3,210', change: '+2.2%', status: 'Scaling' },
  ],
  automation: [
    { title: 'Optimize post time', body: 'Shift Instagram Stories to the 7 PM slot to match peak activity.', severity: 'medium' },
    { title: 'Hashtag refresh', body: 'Swap out low-performing tags with AI-suggested hashtags for the next campaign.', severity: 'low' },
    { title: 'Promote top reels', body: 'Add paid support to the top 3 reels from the 48h window.', severity: 'high' },
  ],
  compliance: [
    { label: 'Policies in review', value: 3 },
    { label: 'Audit alerts', value: 2 },
    { label: 'Failed posts', value: 1 },
  ],
  insight: '',
  next_report: '',
  export_url: '',
};

const dateRanges = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'All time', value: 'all' },
];

export default function AnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [range, setRange] = useState('30');

  useEffect(() => {
    fetchAnalytics();
  }, [range]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const res = await socialApi.getAnalytics({ range });
      setData(res.data || DEFAULT_ANALYTICS);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setData(DEFAULT_ANALYTICS);
    } finally {
      setLoading(false);
    }
  };

  const analytics = data || DEFAULT_ANALYTICS;
  const stats = analytics.stats || DEFAULT_ANALYTICS.stats;
  const chartData = analytics.chartData || DEFAULT_ANALYTICS.chartData;
  const platformDistribution = analytics.platformDistribution || DEFAULT_ANALYTICS.platformDistribution;
  const campaigns = analytics.campaigns || DEFAULT_ANALYTICS.campaigns;
  const automationSuggestions = analytics.automation || DEFAULT_ANALYTICS.automation;
  const complianceSignals = analytics.compliance || DEFAULT_ANALYTICS.compliance;
  const exportUrl = analytics.export_url || '';

  const engagementSummary = useMemo(() => {
    const followers = parseInt((stats[0]?.value || '0').replace(/[^\\d]/g, ''), 10) || 0;
    const reach = parseInt((stats[2]?.value || '0').replace(/[^\\d]/g, ''), 10) || 0;
    const activity = stats.reduce((acc, stat) => acc + (parseFloat(stat.trendValue) || 0), 0);
    return { followers, reach, activity };
  }, [stats]);

  const handleExport = () => {
    if (exportUrl) {
      window.open(exportUrl, '_blank');
      return;
    }
    alert('Export link will appear once data is ready.');
  };

  if (loading) return <div className="py-20"><Loader size="lg" /></div>;

  return (
    <PageContainer
      title="Analytics Dashboard"
      subtitle="Track your social performance and ROI"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1">
            {dateRanges.map((option) => (
              <Button
                key={option.value}
                variant={range === option.value ? 'default' : 'secondary'}
                size="sm"
                onClick={() => setRange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
          <Button variant="secondary" className="gap-2" onClick={handleExport}>
            <Download size={14} />
            Export report
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-tour="social-analytics">
        {stats.map((stat, i) => (
          <SocialAnalyticsCard key={i} {...stat} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Engagement Overview</CardTitle>
            <CardDescription>Daily interaction metrics across all platforms</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                <span className="font-black text-gray-900">Followers</span>
                <span>{engagementSummary.followers.toLocaleString()} total</span>
                <span className="font-black text-gray-900">Reach</span>
                <span>{engagementSummary.reach.toLocaleString()} impressions</span>
                <span className="font-black text-gray-900">Activity</span>
                <span>{engagementSummary.activity.toFixed(1)}% trend sum</span>
              </div>
            </div>
            <div className="pt-6">
              <SocialChart data={chartData} height={300} color="#2563eb" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Platform Distribution</CardTitle>
            <CardDescription>Audience share per network</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {platformDistribution.map((platform, idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-700">
                    {platform.name}
                  </span>
                  <span className="text-[10px] font-black text-gray-400">{platform.value}%</span>
                </div>
                <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all duration-1000', platform.color)}
                    style={{ width: `${platform.value}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="mt-8 p-4 rounded-xl bg-blue-50 border border-blue-100">
              <h5 className="text-[10px] font-black text-blue-900 uppercase tracking-tight mb-2">AI Insight</h5>
              <p className="text-[10px] text-blue-700 font-medium leading-relaxed">
                {analytics.insight ||
                  'Instagram Stories continue to outperform static posts. Schedule more video between 6 PM - 9 PM.'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mt-10">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Campaign Performance</CardTitle>
            <CardDescription>Top campaigns driving the most impact</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {campaigns.map((campaign) => (
              <div
                key={campaign.name}
                className="flex items-center justify-between border-b border-dashed border-gray-100 pb-3 last:border-0"
              >
                <div>
                  <div className="text-sm font-black text-gray-900">{campaign.name}</div>
                  <div className="text-[10px] uppercase tracking-[0.4em] text-gray-500">{campaign.metric}</div>
                </div>
                <div className="text-right text-sm">
                  <div className="text-gray-800 font-black">{campaign.value}</div>
                  <div className="text-[10px] text-gray-500">
                    {campaign.change} · {campaign.status}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="space-y-4">
          <CardHeader>
            <CardTitle>Automation Advisor</CardTitle>
            <CardDescription>Immediate actions for the automation engine</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {automationSuggestions.map((item) => (
              <div key={item.title} className="rounded-xl border border-gray-100 bg-white p-4">
                <div className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400">
                  {item.severity.toUpperCase()} ACTION
                </div>
                <div className="text-sm font-black text-gray-900 mt-1">{item.title}</div>
                <div className="text-[10px] text-gray-500 mt-1">{item.body}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-10">
        {complianceSignals.map((signal) => (
          <Card key={signal.label}>
            <CardHeader>
              <CardTitle className="text-[12px]">{signal.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-gray-900">{signal.value}</div>
              <div className="text-[11px] text-gray-500 mt-2">Current alerts for this bucket</div>
            </CardContent>
          </Card>
        ))}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Insights & Reports</CardTitle>
            <CardDescription>Exportable analytics and next steps</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-xs text-gray-500">
                <div className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-400">Top exec metric</div>
                <div className="text-xl font-black text-gray-900">{engagementSummary.followers.toLocaleString()} Followers</div>
                <div className="mt-1 text-[11px] text-gray-500">Avg trend {engagementSummary.activity.toFixed(1)}%</div>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-xs text-gray-500">
                <div className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-400">Next report</div>
                <div className="text-lg font-black text-gray-900">{analytics.next_report || 'Tomorrow'}</div>
                <div className="mt-1 text-[11px] text-gray-500">Automated PDF + CSV export ready</div>
              </div>
              <Button className="md:col-span-2" variant="secondary" onClick={handleExport}>
                <BarChart3 size={16} className="mr-2" /> Run analytics export
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
