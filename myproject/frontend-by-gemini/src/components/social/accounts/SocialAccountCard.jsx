import React from 'react';
import { 
  Facebook, 
  Instagram, 
  Twitter, 
  Linkedin, 
  Trash2, 
  RefreshCcw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent } from '../../ui/Card';
import Button from '../../ui/Button';
import Badge from '../../ui/Badge';

const SocialAccountCard = ({ account, onDisconnect, onRefresh }) => {
  const getPlatformIcon = (platform) => {
    switch (platform?.toLowerCase()) {
      case 'facebook': return <Facebook className="text-blue-600" size={18} />;
      case 'instagram': return <Instagram className="text-pink-500" size={18} />;
      case 'twitter': case 'x': return <Twitter className="text-gray-900" size={18} />;
      case 'linkedin': return <Linkedin className="text-blue-700" size={18} />;
      default: return <RefreshCcw className="text-gray-400" size={18} />;
    }
  };

  const isExpired = account.token_expires_at && new Date(account.token_expires_at) < new Date();

  return (
    <Card className="hover:border-blue-200 transition-colors">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center border border-gray-100 relative">
               {getPlatformIcon(account.platform_name || account.platform_code)}
               {account.is_active ? (
                 <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                   <CheckCircle2 size={12} className="text-emerald-500 fill-emerald-500/10" />
                 </div>
               ) : (
                 <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                   <AlertCircle size={12} className="text-red-500 fill-red-500/10" />
                 </div>
               )}
            </div>
            <div>
              <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight leading-none mb-1">
                {account.username || account.account_name}
              </h4>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.1em]">
                {account.platform_name || account.platform_code} Account
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="hover:text-red-500" onClick={() => onDisconnect(account.id)}>
              <Trash2 size={14} />
            </Button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-gray-50 flex items-center justify-between">
          <div>
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Last Sync</p>
            <p className="text-[10px] font-bold text-gray-700">
               {account.last_synced_at ? new Date(account.last_synced_at).toLocaleDateString() : 'Never'}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Status</p>
            <Badge variant={isExpired ? 'red' : (account.is_active ? 'green' : 'gray')}>
              {isExpired ? 'Expired' : (account.is_active ? 'Active' : 'Disconnected')}
            </Badge>
          </div>
          {isExpired && (
            <Button size="sm" variant="secondary" className="h-7 px-3 text-[8px]" onClick={() => onRefresh(account.id)}>
              Reconnect
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default SocialAccountCard;
